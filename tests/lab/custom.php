<?php
// Isolated WordPress only: custom labels and JSON field names from the settings page.
if (PHP_SAPI !== 'cli') exit;
$_SERVER['HTTP_HOST'] = 'localhost';
$_SERVER['HTTPS'] = 'on';
$_SERVER['REQUEST_URI'] = '/';
define('WP_ADMIN', true);
require $argv[1].'/wp-load.php';
if (wp_get_environment_type() !== 'local' || !defined('WP_HTTP_BLOCK_EXTERNAL') || !WP_HTTP_BLOCK_EXTERNAL) exit(2);
require_once ABSPATH.'wp-admin/includes/admin.php';
use RedaksiID\Plugin;
global $wpdb;
$table = $wpdb->prefix.'redaksi_id_log';
$checks = [];
function ok($name, $result) { global $checks; if (!$result) throw new RuntimeException($name); $checks[] = $name; }
$previous = get_option('redaksi_id_settings');
$sent = null;
add_filter('pre_http_request', static function ($pre, $args) use (&$sent) {
    $sent = $args['body'];
    return ['headers' => [], 'response' => ['code' => 200, 'message' => 'OK'], 'body' => '{"ok":true}', 'cookies' => []];
}, 10, 2);
$url = 'https://api.openai.com/v1/chat/completions';
$chat = static fn($text, $extra = []) => wp_json_encode(['messages' => [['role' => 'user', 'content' => $text]]] + $extra);
$content = static function () use (&$sent) { return json_decode((string) $sent, true)['messages'][0]['content'] ?? null; };
// Posts the settings form as the page renders it (with settings_rev); pass 'settings_rev' => null for a form without it.
$save = static function (array $post) {
    $post += ['settings_rev' => Plugin::settings_rev()];
    if ($post['settings_rev'] === null) unset($post['settings_rev']);
    $_POST = $post + ['mode' => 'redaksi', 'notice' => 'Uji', 'hosts' => '', 'names' => '1'];
    $_REQUEST = $_POST + ['_wpnonce' => wp_create_nonce('redaksi_id_save')];
    try { do_action('admin_post_redaksi_id_save'); } catch (DomainException $e) { return $e->getMessage() === 'redirect'; }
    return false;
};
$previous_rules = get_option('redaksi_id_rules', null);
// Makes the save's database write of one option row fail (the save writes option rows itself).
$break_write = static fn(string $name) => static fn($q) => preg_match('/^\s*(?:UPDATE|INSERT)\b/i', $q) && str_contains($q, $GLOBALS['wpdb']->options) && str_contains($q, "'".$name."'") ? 'SELECT broken FROM nowhere' : $q;
try {
    update_option('redaksi_id_settings', ['mode' => 'redaksi', 'hosts' => [], 'notice' => 'Uji']);
    delete_option('redaksi_id_rules');
    delete_option('redaksi_id_save_lock');
    wp_set_current_user(1);
    $location = '';
    add_filter('wp_redirect', static function ($to) use (&$location) { $location = $to; throw new DomainException('redirect'); });
    add_filter('wp_die_handler', static fn() => static function () { throw new DomainException('die'); });
    add_filter('override_load_textdomain', static fn($skip, $domain) => $domain === 'redaksi-id' ? true : $skip, 10, 2);
    unload_textdomain('redaksi-id');

    // 0. Without custom rules, an unknown label is left alone.
    wp_remote_post($url, ['body' => $chat('Nomor anggota: A-12345; halo')]);
    ok('default.untouched', $content() === 'Nomor anggota: A-12345; halo');
    ok('default.empty_settings', Plugin::settings()['custom_labels'] === [] && Plugin::settings()['custom_fields'] === []);

    // 1. Saving: valid lines kept, invalid ones dropped, at most 20 each.
    ok('save', $save([
        'custom_labels' => "Nomor anggota\nID pelanggan\n<script>\na.*\nx\nKode.member\nnomor anggota",
        'custom_fields' => "member_id\nCustomer-Code\n../etc\n",
    ]));
    $s = Plugin::settings();
    ok('save.labels', $s['custom_labels'] === ['Nomor anggota', 'ID pelanggan', 'Kode.member']);
    ok('save.fields', $s['custom_fields'] === ['memberid', 'customercode']);
    ok('save.audit', $wpdb->get_var("SELECT event FROM $table ORDER BY id DESC LIMIT 1") === 'custom_rules');
    $many = implode("\n", array_map(static fn($i) => "label$i", range(1, 30)));
    $save(['custom_labels' => $many, 'custom_fields' => '']);
    ok('save.max20', count(Plugin::settings()['custom_labels']) === 20);
    $save(['custom_labels' => "Nomor anggota\nID pelanggan\nKode.member", 'custom_fields' => "member_id\nCustomer-Code"]);

    // 2. Outgoing requests use the rules: labels in text, fields in JSON.
    wp_remote_post($url, ['body' => $chat('Nomor anggota: A-12345; halo')]);
    ok('label.masked', $content() === 'Nomor anggota: [KUSTOM_1]; halo');
    wp_remote_post($url, ['body' => $chat("ID_pelanggan = 77-ZX\nterima kasih")]);
    ok('label.flexible_spacing', $content() === "ID_pelanggan = [KUSTOM_1]\nterima kasih");
    wp_remote_post($url, ['body' => $chat('Kode.member: Q1; KodeXmember: Q2')]);
    ok('label.literal_dot', $content() === 'Kode.member: [KUSTOM_1]; KodeXmember: Q2');
    wp_remote_post($url, ['body' => wp_json_encode(['member_id' => 'M-99881', 'customerCode' => 4471, 'messages' => [['role' => 'user', 'content' => 'halo']]])]);
    $body = json_decode((string) $sent, true);
    ok('field.masked', $body['member_id'] === '[KUSTOM_1]' && $body['customerCode'] === '[KUSTOM_2]');
    ok('log.counts', str_contains((string) $wpdb->get_var("SELECT counts FROM $table ORDER BY id DESC LIMIT 1"), 'KUSTOM'));

    // 3. The self-test and the developer API follow the same rules.
    ok('scanner', str_contains(Plugin::inspect('Nomor anggota: A-12345', true)['output'], '[KUSTOM_1]'));
    ok('api', redaksi_id_redact('ID pelanggan: 9X')['text'] === 'ID pelanggan: [KUSTOM_1]');

    // 4. Values the rules mark are masked whole, whatever their length or shape.
    wp_remote_post($url, ['body' => $chat('Nomor anggota: '.str_repeat('x', 300).'; HP 0812-3456-7890')]);
    ok('label.long_value', $content() === 'Nomor anggota: [KUSTOM_1]; HP [HP_1]');
    wp_remote_post($url, ['body' => $chat('Nomor anggota: 0812-3456-7890 cabang A-123; halo')]);
    ok('label.token_prefixed', $content() === 'Nomor anggota: [KUSTOM_1]; halo');
    wp_remote_post($url, ['body' => $chat('HP: 0812-3456-7890; Nomor anggota: A-1')]);
    ok('label.after_builtin', $content() === 'HP: [HP_1]; Nomor anggota: [KUSTOM_1]');
    wp_remote_post($url, ['body' => wp_json_encode(['member_id' => true, 'customer_code' => ['tier' => 'gold', 'vip' => false], 'messages' => [['role' => 'user', 'content' => 'halo']]])]);
    $body = json_decode((string) $sent, true);
    ok('field.bool', $body['member_id'] === '[KUSTOM_1]');
    ok('field.object', $body['customer_code'] === '[KUSTOM_2]' && !str_contains((string) $sent, 'gold'));
    // Hosts without mbstring can still save rules.
    $probe = 'require "'.addslashes($argv[1]).'/wp-load.php"; echo json_encode([RedaksiID\\Plugin::rules(["Nomor Anggota","nomor anggota"], false), RedaksiID\\Plugin::rules(["Member_ID"], true)]);';
    $nomb = shell_exec(escapeshellarg(PHP_BINARY).' -d disable_functions=mb_strtolower -r '.escapeshellarg('$_SERVER["HTTP_HOST"]="localhost"; '.$probe).' 2>&1');
    ok('rules.no_mbstring', str_ends_with(trim((string) $nomb), '[["Nomor Anggota"],["memberid"]]'));

    // 5. Saving settings: stale forms are refused, absent rule fields are kept, failures are reported.
    ob_start(); RedaksiID\dashboard(); $form = ob_get_clean();
    ok('save.rev_rendered', preg_match('/name="settings_rev" value="([a-f0-9]{32})"/', $form, $rev) === 1);
    $before = Plugin::settings();
    ok('save.without_rules_kept', $save(['names' => '1']) && Plugin::settings()['custom_labels'] === $before['custom_labels'] && Plugin::settings()['custom_fields'] === $before['custom_fields']);
    ob_start(); RedaksiID\dashboard(); preg_match('/name="settings_rev" value="([a-f0-9]{32})"/', ob_get_clean(), $rev);
    $stale = $rev[1];
    ok('save.current_rev', $save(['settings_rev' => $stale, 'custom_labels' => "Nomor anggota\nID pelanggan\nKode.member\nNo polis", 'custom_fields' => "member_id\nCustomer-Code"]));
    $saved_rules = Plugin::settings()['custom_labels'];
    // $save() returns true only when the handler reached its redirect; a refusal dies before it.
    ok('save.stale_refused', !$save(['settings_rev' => $stale, 'custom_labels' => '', 'custom_fields' => '']) && Plugin::settings()['custom_labels'] === $saved_rules);
    $location = '';
    $block_write = $break_write('redaksi_id_settings');
    add_filter('query', $block_write); $suppress = $wpdb->suppress_errors(true);
    $save(['custom_labels' => 'Nomor baru', 'custom_fields' => '']);
    remove_filter('query', $block_write); $wpdb->suppress_errors($suppress);
    ok('save.failure_reported', str_contains($location, 'error=save') && !str_contains($location, 'saved=1') && Plugin::settings()['custom_labels'] === $saved_rules && get_option('redaksi_id_rules')['labels'] === $saved_rules);
    $_GET = ['error' => 'save'];
    ob_start(); RedaksiID\dashboard(); $html = ob_get_clean();
    $_GET = [];
    ok('save.failure_shown', str_contains($html, 'notice-error') && str_contains($html, 'were not saved'));
    // A rule change is saved together with its audit row and its kept copy, or not at all.
    $audits = static fn() => (int) $wpdb->get_var("SELECT COUNT(*) FROM $table WHERE event='custom_rules'");
    $n = $audits();
    $rules_before = Plugin::settings()['custom_labels'];
    $kept_before = get_option('redaksi_id_rules');
    $break = static fn($q) => str_contains($q, 'redaksi_id_log') && str_starts_with(ltrim($q), 'INSERT') ? 'SELECT broken FROM nowhere' : $q;
    add_filter('query', $break);
    $suppress = $wpdb->suppress_errors(true);
    $location = '';
    $save(['custom_labels' => "Nomor anggota\nNo polis", 'custom_fields' => 'member_id']);
    remove_filter('query', $break);
    $wpdb->suppress_errors($suppress);
    ok('audit.failure_rolls_back', str_contains($location, 'error=save') && $audits() === $n && Plugin::settings()['custom_labels'] === $rules_before && get_option('redaksi_id_rules') === $kept_before);
    $block_copy = $break_write('redaksi_id_rules');
    add_filter('query', $block_copy); $suppress = $wpdb->suppress_errors(true);
    $location = '';
    $save(['custom_labels' => "Nomor anggota\nNo polis", 'custom_fields' => 'member_id']);
    remove_filter('query', $block_copy); $wpdb->suppress_errors($suppress);
    ok('copy.failure_rolls_back', str_contains($location, 'error=save') && Plugin::settings()['custom_labels'] === $rules_before && get_option('redaksi_id_rules') === $kept_before);
    ok('audit.one_row_per_change', $save(['custom_labels' => "Nomor anggota\nNo polis", 'custom_fields' => 'member_id']) && $save(['custom_labels' => 'Nomor anggota', 'custom_fields' => 'member_id']) && $audits() === $n + 2);
    ok('audit.no_row_without_change', $save(['custom_labels' => 'Nomor anggota', 'custom_fields' => 'member_id']) && $audits() === $n + 2);
    $save(['custom_labels' => "Nomor anggota\nNo polis", 'custom_fields' => 'member_id']);
    // A form that sends rules must carry settings_rev; a form without rule fields keeps the stored rules.
    ok('save.rules_need_rev', !$save(['settings_rev' => null, 'custom_labels' => '', 'custom_fields' => '']) && Plugin::settings()['custom_labels'] === ['Nomor anggota', 'No polis']);
    ok('save.legacy_form_keeps_rules', $save(['settings_rev' => null]) && Plugin::settings()['custom_labels'] === ['Nomor anggota', 'No polis']);
    // Protocol fields cannot be custom fields, and discarded lines are reported.
    $location = '';
    $save(['custom_labels' => "Nomor anggota\nNo polis\na*b", 'custom_fields' => "member_id\nstream\ntool_choice\nnamä"]);
    ok('fields.protocol_refused', Plugin::settings()['custom_fields'] === ['memberid'] && Plugin::rules(['stream', 'Model', 'messages', 'member_id', 'presence_penalty', 'top_k', 'seed', 'reasoning_effort', 'system_instruction'], true) === ['memberid']);
    ok('save.discarded_reported', str_contains($location, 'discarded=4'));
    $_GET = ['saved' => '1', 'discarded' => '4'];
    ob_start(); RedaksiID\dashboard(); $html = ob_get_clean();
    $_GET = [];
    ok('save.discarded_shown', str_contains($html, '4 lines were not valid rules and were discarded'));

    // 7. Edge cases from review.
    $f = new RedaksiID\Filter(true, false, ['labels' => ['Nomor anggota']]);
    ok('label.keeps_scoped_token', preg_match('/^Nomor anggota: \[EMAIL_1_[a-p]{32}\]$/', $f->redact('Nomor anggota: alice@example.test')) === 1);
    $f = new RedaksiID\Filter(false, false, ['labels' => ['Nomor anggota']]);
    ok('label.keeps_token_after_space', $f->redact('Nomor anggota:   alice@example.test') === 'Nomor anggota:   [EMAIL_1]');
    $f = new RedaksiID\Filter(false, false, ['fields' => ['nama']]);
    $out = json_decode((string) $f->body(wp_json_encode(['nama' => ['status' => true, 'gelar' => 'dr'], 'x' => 1])), true);
    ok('field.builtin_name_whole', $out['nama'] === '[KUSTOM_1]');
    $f = new RedaksiID\Filter(false, false, ['fields' => ['nama']]);
    ok('field.builtin_name_string', json_decode((string) $f->body(wp_json_encode(['nama' => 'Budi Santoso'])), true)['nama'] === '[NAMA_1]');
    // A malformed body that merely starts with a KUSTOM token is still held for its format.
    $held = false;
    try { RedaksiID\Guard::input('[KUSTOM_1] {"a":'); } catch (Throwable $e) { $held = true; }
    ok('kustom.not_text_prefix', $held && !RedaksiID\Filter::startsWithToken('[KUSTOM_1] x') && RedaksiID\Filter::startsWithToken('[HP_1] x'));
    // A save in progress elsewhere holds a short lock; a stale lock is taken over; only the owner releases it.
    $lock = static fn() => $wpdb->get_var("SELECT option_value FROM {$wpdb->options} WHERE option_name = 'redaksi_id_save_lock'");
    $wpdb->query($wpdb->prepare("INSERT INTO {$wpdb->options} (option_name, option_value, autoload) VALUES ('redaksi_id_save_lock', %s, 'off')", 'other:'.time()));
    wp_cache_delete('redaksi_id_save_lock', 'options'); wp_cache_delete('notoptions', 'options');
    ok('save.locked_refused', !$save(['custom_labels' => 'Nomor C', 'custom_fields' => '']) && Plugin::settings()['custom_labels'] === ['Nomor anggota', 'No polis'] && $lock() === 'other:'.(int) explode(':', (string) $lock())[1]);
    ok('lock.foreign_kept', Plugin::lock() === null && (Plugin::unlock('mine:1') || true) && str_starts_with((string) $lock(), 'other:'));
    $wpdb->update($wpdb->options, ['option_value' => 'other:'.(time() - 120)], ['option_name' => 'redaksi_id_save_lock']);
    wp_cache_delete('redaksi_id_save_lock', 'options');
    $location = '';
    ok('save.stale_lock_taken', $save(['custom_labels' => "Nomor anggota\nNo polis\nNo kartu", 'custom_fields' => 'member_id']) && str_contains($location, 'saved=1') && in_array('No kartu', Plugin::settings()['custom_labels'], true) && $lock() === null);
    $save(['custom_labels' => "Nomor anggota\nNo polis", 'custom_fields' => 'member_id']);
    // Other requests see only a committed save. Just before the rule copy is written (settings already written
    // in the transaction), a second connection still reads the old rules, and the object cache, which a
    // persistent cache shares between requests, holds no uncommitted settings.
    $seen_during = null;
    $cache_during = [];
    $peek = static function ($q) use (&$seen_during, &$cache_during, $wpdb) {
        if ($seen_during === null && preg_match('/^\s*(?:UPDATE|INSERT)\b/i', $q) && str_contains($q, "'redaksi_id_rules'")) {
            $other = new wpdb(DB_USER, DB_PASSWORD, DB_NAME, DB_HOST);
            $seen_during = maybe_unserialize($other->get_var($other->prepare("SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", 'redaksi_id_settings')));
            $other->close();
            $all = wp_cache_get('alloptions', 'options');
            $cache_during = [wp_cache_get('redaksi_id_settings', 'options'), is_array($all) ? ($all['redaksi_id_settings'] ?? false) : false];
        }
        return $q;
    };
    add_filter('query', $peek);
    $location = '';
    $save(['custom_labels' => 'Nomor anggota', 'custom_fields' => 'member_id']);
    remove_filter('query', $peek);
    $uncached = true;
    foreach ($cache_during as $cached) if ($cached !== false && (maybe_unserialize($cached)['custom_labels'] ?? null) === ['Nomor anggota']) $uncached = false;
    ok('save.uncommitted_hidden', is_array($seen_during) && $seen_during['custom_labels'] === ['Nomor anggota', 'No polis'] && Plugin::settings()['custom_labels'] === ['Nomor anggota']);
    ok('save.uncommitted_not_cached', $seen_during !== null && $uncached);
    $save(['custom_labels' => "Nomor anggota\nNo polis", 'custom_fields' => 'member_id']);
    // A save whose lock expires while it runs: a newer save takes the lock over and commits settings, rule copy
    // and audit row; the older save then writes nothing and does not undo the newer one.
    $outer_post = null;
    $newer_ok = null;
    $takeover = static function ($pre) use ($wpdb, $save, &$outer_post, &$newer_ok) {
        static $busy = false;
        if ($busy) return $pre;
        $busy = true;
        $outer_post = $_POST;
        $wpdb->update($wpdb->options, ['option_value' => 'old:'.(time() - 120)], ['option_name' => 'redaksi_id_save_lock']);
        wp_cache_delete('redaksi_id_save_lock', 'options');
        $newer_ok = $save(['custom_labels' => 'Nomor B', 'custom_fields' => 'member_id']);
        $_POST = $_REQUEST = $outer_post;
        return $pre;
    };
    $n = $audits();
    add_filter('pre_option_redaksi_id_rules', $takeover);
    $location = '';
    $_POST = ['settings_rev' => Plugin::settings_rev(), 'custom_labels' => 'Nomor X', 'custom_fields' => '', 'mode' => 'redaksi', 'notice' => 'Uji', 'hosts' => '', 'names' => '1'];
    $_REQUEST = $_POST + ['_wpnonce' => wp_create_nonce('redaksi_id_save')];
    try { do_action('admin_post_redaksi_id_save'); } catch (DomainException $e) { }
    remove_filter('pre_option_redaksi_id_rules', $takeover);
    wp_cache_delete('alloptions', 'options'); wp_cache_delete('redaksi_id_settings', 'options'); wp_cache_delete('redaksi_id_rules', 'options');
    ok('save.lost_lock_writes_nothing', $newer_ok === true && str_contains($location, 'error=save')
        && Plugin::settings()['custom_labels'] === ['Nomor B'] && get_option('redaksi_id_rules')['labels'] === ['Nomor B'] && $audits() === $n + 1 && $lock() === null);
    // A transaction that does not start stops the save before any write.
    $no_tx = static fn($q) => trim($q) === 'START TRANSACTION' ? 'START TRANSACTION BROKEN' : $q;
    add_filter('query', $no_tx);
    $suppress = $wpdb->suppress_errors(true);
    $location = '';
    $save(['custom_labels' => 'Nomor Y', 'custom_fields' => 'member_id']);
    remove_filter('query', $no_tx);
    $wpdb->suppress_errors($suppress);
    ok('save.no_transaction_no_write', str_contains($location, 'error=save') && Plugin::settings()['custom_labels'] === ['Nomor B'] && $audits() === $n + 1 && $lock() === null);
    $wpdb->delete($wpdb->options, ['option_name' => 'redaksi_id_save_lock']); wp_cache_delete('redaksi_id_save_lock', 'options');
    $save(['custom_labels' => "Nomor anggota\nNo polis", 'custom_fields' => 'member_id']);
    // Rule changes need transactional tables; other settings still save.
    ok('engine.detected', Plugin::transactional() === true);
    $wpdb->query("ALTER TABLE $table ENGINE=MyISAM");
    $location = '';
    $save(['custom_labels' => 'Nomor Z', 'custom_fields' => 'member_id']);
    $refused_rules = str_contains($location, 'error=engine') && Plugin::settings()['custom_labels'] === ['Nomor anggota', 'No polis'];
    $location = '';
    $save(['custom_labels' => "Nomor anggota\nNo polis", 'custom_fields' => 'member_id', 'names' => '']);
    $other_saved = str_contains($location, 'saved=1') && Plugin::settings()['names'] === false;
    $wpdb->query("ALTER TABLE $table ENGINE=InnoDB");
    ok('engine.myisam_refuses_rule_change', $refused_rules && Plugin::transactional() === true);
    ok('engine.myisam_other_settings_save', $other_saved);
    // With a MyISAM options table, a save that leaves the rules alone writes one option row, which is atomic
    // on any engine; a rule change is still refused.
    $wpdb->query("ALTER TABLE {$wpdb->options} ENGINE=MyISAM");
    $writes = [];
    $count_writes = static function ($q) use (&$writes, $wpdb) {
        if (preg_match('/^\s*(?:UPDATE|INSERT)\b/i', $q) && str_contains($q, $wpdb->options) && preg_match("/'(redaksi_id_settings|redaksi_id_rules)'/", $q, $m)) $writes[] = $m[1];
        return $q;
    };
    add_filter('query', $count_writes);
    $location = '';
    $save(['custom_labels' => "Nomor anggota\nNo polis", 'custom_fields' => 'member_id', 'names' => '1']);
    remove_filter('query', $count_writes);
    $one_write = str_contains($location, 'saved=1') && $writes === ['redaksi_id_settings'] && Plugin::settings()['names'] === true;
    // Even with the rule copy missing (its creation failed), a non-rule save on MyISAM writes one row.
    $copy_kept = get_option('redaksi_id_rules');
    delete_option('redaksi_id_rules');
    $writes = [];
    add_filter('query', $count_writes);
    $location = '';
    $save(['custom_labels' => "Nomor anggota\nNo polis", 'custom_fields' => 'member_id', 'names' => '']);
    remove_filter('query', $count_writes);
    $one_write_no_copy = str_contains($location, 'saved=1') && $writes === ['redaksi_id_settings'] && Plugin::settings()['names'] === false;
    update_option('redaksi_id_rules', $copy_kept, true);
    $location = '';
    $save(['custom_labels' => 'Nomor Z', 'custom_fields' => 'member_id']);
    $rules_refused = str_contains($location, 'error=engine') && Plugin::settings()['custom_labels'] === ['Nomor anggota', 'No polis'];
    $wpdb->query("ALTER TABLE {$wpdb->options} ENGINE=InnoDB");
    ok('engine.myisam_options_one_write', $one_write);
    ok('engine.myisam_options_one_write_without_copy', $one_write_no_copy);
    ok('engine.myisam_options_rules_refused', $rules_refused && Plugin::transactional() === true);
    $_GET = ['error' => 'engine'];
    ob_start(); RedaksiID\dashboard(); $html = ob_get_clean();
    $_GET = [];
    ok('engine.notice_shown', str_contains($html, 'InnoDB'));
    $mine = Plugin::lock();
    ok('lock.exclusive', is_string($mine) && Plugin::lock() === null);
    Plugin::unlock($mine);
    ok('lock.released', $lock() === null);
    // A fresh installation does not adopt rules left by a deleted one.
    $current = get_option('redaksi_id_settings');
    delete_option('redaksi_id_settings');
    Plugin::install();
    ok('install.fresh_copy', get_option('redaksi_id_rules', null) === ['labels' => [], 'fields' => []]);
    ok('install.fresh_drops_old_rules', Plugin::settings()['custom_labels'] === []
        && array_key_exists('custom_labels', (array) get_option('redaksi_id_settings')) && array_key_exists('custom_fields', (array) get_option('redaksi_id_settings')));
    update_option('redaksi_id_settings', $current);
    // An installation upgraded from 0.4.0 gets its rule copy on the next load, so later saves write one row.
    delete_option('redaksi_id_rules');
    Plugin::upgrade();
    ok('upgrade.copy_created', get_option('redaksi_id_rules', null) === ['labels' => Plugin::settings()['custom_labels'], 'fields' => Plugin::settings()['custom_fields']]);
    update_option('redaksi_id_rules', ['labels' => ['Nomor anggota', 'No polis'], 'fields' => ['memberid']], false);
    // A save by an older version drops the rule keys; the kept copy restores them.
    $current = get_option('redaksi_id_settings');
    update_option('redaksi_id_settings', ['mode' => 'redaksi', 'hosts' => [], 'notice' => 'Uji', 'names' => true]);
    ok('rollback.rules_restored', Plugin::settings()['custom_labels'] === ['Nomor anggota', 'No polis'] && Plugin::settings()['custom_fields'] === ['memberid']);
    update_option('redaksi_id_settings', $current);

    // 6. The settings page shows the saved rules.
    ob_start(); RedaksiID\dashboard(); $html = ob_get_clean();
    ok('admin.rendered', str_contains($html, 'name="custom_labels"') && str_contains($html, 'Nomor anggota') && str_contains($html, 'name="custom_fields"'));
    echo json_encode(['scope' => 'local-mock', 'wordpress' => get_bloginfo('version'), 'checks' => count($checks), 'passed' => $checks], JSON_PRETTY_PRINT), "\n";
} finally {
    update_option('redaksi_id_settings', $previous);
    if ($previous_rules === null) delete_option('redaksi_id_rules'); else update_option('redaksi_id_rules', $previous_rules, false);
    delete_option('redaksi_id_save_lock');
}
