<?php
// Isolated WordPress only: the setup checklist, the main switch, the AI Engine streaming button and the AI Puffer warning.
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

/** The three methods of AI Engine 4.0.1 that the button uses. */
class Fake_AI_Engine {
    public array $options = ['ai_streaming' => true, 'other' => 'kept'];
    public bool $allowed = true, $broken = false;
    public function get_option($name, $default = null) { return $this->options[$name] ?? $default; }
    public function patch_options(array $changes) { if (!$this->broken) $this->options = $changes + $this->options; return $this->options; }
    public function can_access_settings() { return $this->allowed; }
}
/** Before patch_options() existed. */
class Old_AI_Engine {
    public array $options = ['ai_streaming' => true];
    public function get_option($name, $default = null) { return $this->options[$name] ?? $default; }
    public function update_option($name, $value) { $this->options[$name] = $value; return $this->options; }
}
$previous = get_option('redaksi_id_settings');
$page = static function () { ob_start(); RedaksiID\dashboard(); return ob_get_clean(); };
$badge = static function () {
    global $submenu;
    $submenu = [];
    do_action('admin_menu');
    foreach ($submenu['options-general.php'] ?? [] as $item) if ($item[2] === 'redaksi-id') return $item[0];
    return '';
};
$went = '';
add_filter('wp_die_handler', static fn() => static function ($m) { throw new DomainException('die: ' . (is_string($m) ? $m : '')); });
add_filter('wp_redirect', static function ($to) use (&$went) { $went = $to; throw new DomainException('redirect'); });
$post = static function (string $action, array $fields, ?string $nonce = null) use (&$went): string {
    $went = '';
    $_POST = $fields;
    $_REQUEST = $fields + ['_wpnonce' => $nonce ?? wp_create_nonce($action)];
    $said = '';
    try { do_action('admin_post_' . $action); } catch (DomainException $e) { $said = $e->getMessage(); }
    $_POST = $_REQUEST = [];
    return $said;
};
$switch = static fn(string $on, ?string $rev = null) => $post('redaksi_id_switch', ['on' => $on, 'settings_rev' => $rev ?? Plugin::settings_rev()]);
$last = static fn() => $wpdb->get_row("SELECT * FROM $table ORDER BY id DESC LIMIT 1");
$add = static fn($event, $reason = '', $mode = 'redaksi') => $wpdb->insert($table, ['waktu' => gmdate('Y-m-d H:i:s'), 'host' => 'api.openai.com', 'mode' => $mode, 'event' => $event, 'counts' => '{}', 'reason' => $reason]);
$steps = static fn($html) => preg_match_all('/<li class="rid-step rid-step-(done|todo|warn)"/', $html, $m) ? $m[1] : [];
try {
    wp_set_current_user(1);
    add_filter('override_load_textdomain', static fn($skip, $domain) => $domain === 'redaksi-id' ? true : $skip, 10, 2);
    unload_textdomain('redaksi-id', true);
    remove_shortcode('aipkit_chatbot');
    delete_option('redaksi_id_unlisted');
    $own = ['mode' => 'redaksi', 'hosts' => ['ai.example.test'], 'notice' => '', 'names' => false, 'preview' => true, 'restore_contact' => true, 'custom_labels' => ['Nomor anggota'], 'custom_fields' => ['member_id'], 'preview_selector' => ''];
    update_option('redaksi_id_settings', $own);
    $wpdb->query("DELETE FROM $table");

    // 1. Without AI Engine: protection is on, one message is still to be seen. The page does not claim more.
    unset($GLOBALS['mwai_core']);
    $html = $page();
    ok('steps.no_ai_engine', $steps($html) === ['done', 'todo'] && str_contains($html, '1 step left') && !str_contains($html, 'Protection is on') && !str_contains($html, 'AI Engine is still on'));
    ok('badge.quiet', !str_contains($badge(), 'awaiting-mod'));

    // 2. AI Engine starts with streaming on, and every message is refused then: said before a visitor runs into it.
    $GLOBALS['mwai_core'] = $engine = new Fake_AI_Engine();
    $html = $page();
    // Function calls are a separate problem, so their warning stays next to the streaming step; refused streaming does not repeat it.
    $add('input_guard', 'stream');
    ok('refused.streaming_said_once', !str_contains($page(), 'in the last 24 hours was refused'));
    $add('input_guard', 'tools');
    ok('refused.tools_still_said', str_contains($page(), '1 request in the last 24 hours was refused'));
    // With protection off there is no checklist, so the menu count needs its explanation on the page.
    $wpdb->query("DELETE FROM $table WHERE reason='tools'");
    $switch('0');
    ok('refused.said_without_checklist', str_contains($badge(), 'count-1') && str_contains($page(), '1 request in the last 24 hours was refused'));
    $switch('1');
    $wpdb->query("DELETE FROM $table WHERE event IN ('input_guard','mode')");
    ok('steps.streaming_on', $steps($html) === ['done', 'warn', 'todo'] && str_contains($html, '2 steps left') && str_contains($html, 'value="redaksi_id_stream_off"') && str_contains($html, 'Turn off streaming'));
    ok('badge.streaming', str_contains($badge(), 'count-1'));

    // 3. The button changes only that setting, writes one log row, and old refusals stop asking for attention.
    $add('input_guard', 'stream');
    $add('input_guard', 'stream');
    ok('refused.before', Plugin::blocked_recent() === 2);
    ok('stream_off.bad_nonce', str_starts_with($post('redaksi_id_stream_off', [], 'x'), 'die') && $engine->options['ai_streaming'] === true);
    $engine->allowed = false;
    ok('stream_off.ai_engine_access', str_starts_with($post('redaksi_id_stream_off', []), 'die') && $engine->options['ai_streaming'] === true);
    $engine->allowed = true;
    wp_set_current_user(0);
    ok('stream_off.capability', str_starts_with($post('redaksi_id_stream_off', []), 'die') && $engine->options['ai_streaming'] === true);
    wp_set_current_user(1);
    $post('redaksi_id_stream_off', []);
    ok('stream_off.changed', $engine->options === ['ai_streaming' => false, 'other' => 'kept'] && str_contains($went, 'page=redaksi-id') && !str_contains($went, 'error'));
    ok('stream_off.logged', $last()->event === 'stream_off' && Plugin::blocked_recent() === 0);
    $add('input_guard', 'stream');
    ok('refused.after_again', Plugin::blocked_recent() === 1);
    $wpdb->query("DELETE FROM $table WHERE event='input_guard'");
    $html = $page();
    ok('steps.streaming_off', $steps($html) === ['done', 'done', 'todo'] && str_contains($html, '1 step left') && !str_contains($html, 'redaksi_id_stream_off') && str_contains($html, 'AI Engine streaming turned off'));
    // A second click, for example from an old tab, changes and logs nothing.
    $rows = (int) $wpdb->get_var("SELECT COUNT(*) FROM $table");
    $post('redaksi_id_stream_off', []);
    ok('stream_off.twice', (int) $wpdb->get_var("SELECT COUNT(*) FROM $table") === $rows);
    $engine->options['ai_streaming'] = $engine->broken = true;
    $post('redaksi_id_stream_off', []);
    $_GET['error'] = 'stream';
    ok('stream_off.failure_reported', str_contains($went, 'error=stream') && str_contains($page(), 'notice-error') && (int) $wpdb->get_var("SELECT COUNT(*) FROM $table") === $rows);
    unset($_GET['error']);
    $GLOBALS['mwai_core'] = $old = new Old_AI_Engine();
    $post('redaksi_id_stream_off', []);
    ok('stream_off.older_ai_engine', $old->options['ai_streaming'] === false);

    // 4. A request without a body (AI Engine fetching its model list) is not a checked message.
    add_filter('pre_http_request', static fn() => ['headers' => [], 'response' => ['code' => 200, 'message' => 'OK'], 'body' => '{}', 'cookies' => []], 10);
    $rows = (int) $wpdb->get_var("SELECT COUNT(*) FROM $table");
    wp_remote_get('https://api.openai.com/v1/models');
    ok('seen.not_by_model_list', (int) $wpdb->get_var("SELECT COUNT(*) FROM $table") === $rows && !Plugin::seen());
    $add('request', '', 'monitor');
    $wpdb->insert($table, ['waktu' => gmdate('Y-m-d H:i:s'), 'host' => 'api.openai.com', 'mode' => 'monitor', 'event' => 'request', 'counts' => '{"HP":1}', 'reason' => '']);
    ok('seen.not_by_monitor', !Plugin::seen());
    // A request in which nothing was hidden, for example from another feature or logged before 0.7.0, proves nothing.
    $add('request');
    wp_remote_post('https://api.openai.com/v1/chat/completions', ['body' => wp_json_encode(['messages' => [['role' => 'user', 'content' => 'Halo']]])]);
    ok('seen.not_without_data', !Plugin::seen() && $steps($page()) === ['done', 'done', 'todo'] && str_contains($page(), 'HP: 0812-3456-7890'));
    wp_remote_post('https://api.openai.com/v1/chat/completions', ['body' => wp_json_encode(['messages' => [['role' => 'user', 'content' => 'HP: 0812-3456-7890']]])]);
    $html = $page();
    ok('seen.by_message', Plugin::seen() && $steps($html) === [] && str_contains($html, 'Protection is on') && str_contains($html, 'rid-status-on'));

    // 5. The main switch saves at once and leaves every other setting alone, both ways.
    ok('switch.shown_on', str_contains($html, 'role="switch" aria-checked="true"'));
    ok('switch.bad_nonce', str_starts_with($post('redaksi_id_switch', ['on' => '0'], 'x'), 'die') && Plugin::settings()['mode'] === 'redaksi');
    ok('switch.bad_value', str_starts_with($post('redaksi_id_switch', ['on' => 'maybe']), 'die') && str_starts_with($post('redaksi_id_switch', []), 'die') && Plugin::settings()['mode'] === 'redaksi');
    $before = Plugin::settings();
    $switch('0');
    $off = Plugin::settings();
    ok('switch.off', $off['mode'] === 'monitor' && $last()->event === 'mode' && $last()->mode === 'monitor');
    $html = $page();
    ok('switch.off_is_said', str_contains($html, 'Protection is off') && str_contains($html, 'rid-status-off') && str_contains($html, 'aria-checked="false"') && str_contains($html, 'still receives the original messages') && $steps($html) === []);
    ok('switch.off_logged', str_contains($html, 'Protection turned off'));
    $switch('1');
    $back = Plugin::settings();
    $same = static function ($a) { unset($a['mode'], $a['confirm_monitor']); ksort($a); return $a; };
    ok('switch.on_again', $back['mode'] === 'redaksi' && $same($back) === $same($before) && $same($off) === $same($before));
    $stored = (array) get_option('redaksi_id_settings');
    ok('switch.defaults_stay_automatic', $stored['notice'] === '' && $stored['preview_selector'] === '');
    $rows = (int) $wpdb->get_var("SELECT COUNT(*) FROM $table");
    $switch('1');
    ok('switch.on_logged', str_contains($page(), 'Protection turned on'));
    ok('switch.same_state_not_logged', (int) $wpdb->get_var("SELECT COUNT(*) FROM $table") === $rows);
    wp_set_current_user(0);
    ok('switch.capability', str_starts_with($switch('0'), 'die') && Plugin::settings()['mode'] === 'redaksi');
    wp_set_current_user(1);
    $lock = Plugin::lock();
    ok('switch.waits_for_lock', str_starts_with($switch('0'), 'die') && Plugin::settings()['mode'] === 'redaksi');
    Plugin::unlock($lock);
    // Turning off from a page opened before someone else saved is refused; turning on is always safe.
    $rev = Plugin::settings_rev();
    update_option('redaksi_id_settings', ['names' => true] + (array) get_option('redaksi_id_settings'));
    ok('switch.stale_off_refused', str_contains($switch('0', $rev), 'another session') && Plugin::settings()['mode'] === 'redaksi');
    ok('switch.off_without_rev_refused', str_contains($post('redaksi_id_switch', ['on' => '0']), 'another session') && Plugin::settings()['mode'] === 'redaksi');
    ok('switch.form_sends_rev', preg_match('/value="redaksi_id_switch">.*?name="settings_rev" value="' . Plugin::settings_rev() . '"/s', $page()) === 1);
    $switch('0');
    ok('switch.stale_on_accepted', $switch('1', $rev) === 'redirect' && Plugin::settings()['mode'] === 'redaksi');
    // A settings form opened before the switch was used is refused, so it cannot undo it.
    $rev = Plugin::settings_rev();
    $switch('0');
    ok('switch.stale_form_refused', str_contains($post('redaksi_id_save', ['notice' => '', 'hosts' => '', 'settings_rev' => $rev]), 'another session') && Plugin::settings()['mode'] === 'monitor');

    // 6. The settings form no longer asks for the mode: saving it keeps whatever the switch says.
    $html = $page();
    ok('form.no_mode', !str_contains($html, 'name="mode"'));
    $post('redaksi_id_save', ['notice' => '', 'hosts' => '', 'restore_contact' => '1', 'custom_labels' => 'Nomor anggota', 'custom_fields' => '', 'settings_rev' => Plugin::settings_rev()]);
    ok('form.keeps_off', Plugin::settings()['mode'] === 'monitor' && Plugin::settings()['restore_contact'] === true && Plugin::settings()['preview'] === false);
    $switch('1');
    $post('redaksi_id_save', ['notice' => '', 'hosts' => '', 'names' => '1', 'custom_labels' => '', 'custom_fields' => '', 'settings_rev' => Plugin::settings_rev()]);
    ok('form.keeps_on', Plugin::settings()['mode'] === 'redaksi' && Plugin::settings()['names'] === true);

    // 7. The everyday view is short: the rest is folded, and opens when it is needed.
    $fold = static fn($html, $id) => preg_match('/<details id="' . $id . '" class="rid-fold"( open)?>/', $html, $m) ? isset($m[1]) : null;
    $html = $page();
    ok('folds.closed', [$fold($html, 'scan'), $fold($html, 'log'), $fold($html, 'rid-settings')] === [false, false, false]);
    $_POST = ['redaksi_id_scan' => '1', 'redaksi_id_scan_text' => 'Halo', '_wpnonce' => wp_create_nonce('redaksi_id_scan')];
    $_REQUEST = $_POST;
    ok('folds.scan_result', $fold($page(), 'scan') === true);
    $_POST = $_REQUEST = [];
    $_GET['logpage'] = 2;
    ok('folds.log_page', $fold($page(), 'log') === true);
    unset($_GET['logpage']);
    update_option('redaksi_id_unlisted', ['api.groq.com' => time()], false);
    $html = $page();
    ok('folds.unlisted_host', $fold($html, 'rid-settings') === true && str_contains($html, '<details id="rid-advanced" open>'));
    delete_option('redaksi_id_unlisted');

    // 8. AI Puffer's chatbot opens its own connection: its messages are neither seen nor hidden, so the page must say so.
    $GLOBALS['mwai_core'] = null;
    add_shortcode('aipkit_chatbot', '__return_empty_string');
    $html = $page();
    ok('puffer.warned', str_contains($html, '<strong>AI Puffer chatbots are not protected.</strong>') && str_contains($html, 'rid-status-attention') && !str_contains($html, 'Protection is on') && str_contains($badge(), 'count-1'));
    $wpdb->query("DELETE FROM $table");
    ok('puffer.no_impossible_step', $steps($page()) === []);
    ok('puffer.no_visitor_preview', !str_contains(Plugin::PREVIEW_SELECTOR, 'aipkit'));
    $GLOBALS['mwai_core'] = new Fake_AI_Engine();
    $html = $page();
    ok('puffer.next_to_ai_engine', $steps($html) === ['done', 'warn', 'todo'] && str_contains($html, '<strong>AI Puffer chatbots are not protected.</strong>'));
    remove_shortcode('aipkit_chatbot');
    ok('puffer.quiet_without', !str_contains($page(), '<strong>AI Puffer chatbots are not protected.</strong>'));

    echo json_encode(['scope' => 'local-mock', 'wordpress' => get_bloginfo('version'), 'checks' => count($checks), 'passed' => $checks], JSON_PRETTY_PRINT), "\n";
} finally {
    update_option('redaksi_id_settings', $previous);
    delete_option('redaksi_id_unlisted');
}
