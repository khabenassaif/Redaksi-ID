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
$save = static function (array $post) {
    $_POST = $post + ['mode' => 'redaksi', 'notice' => 'Uji', 'hosts' => '', 'names' => '1'];
    $_REQUEST = $_POST + ['_wpnonce' => wp_create_nonce('redaksi_id_save')];
    try { do_action('admin_post_redaksi_id_save'); } catch (DomainException $e) { return $e->getMessage() === 'redirect'; }
    return false;
};
try {
    update_option('redaksi_id_settings', ['mode' => 'redaksi', 'hosts' => [], 'notice' => 'Uji']);
    wp_set_current_user(1);
    add_filter('wp_redirect', static function () { throw new DomainException('redirect'); });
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

    // 4. The settings page shows the saved rules.
    ob_start(); RedaksiID\dashboard(); $html = ob_get_clean();
    ok('admin.rendered', str_contains($html, 'name="custom_labels"') && str_contains($html, 'Nomor anggota') && str_contains($html, 'name="custom_fields"'));
    echo json_encode(['scope' => 'local-mock', 'wordpress' => get_bloginfo('version'), 'checks' => count($checks), 'passed' => $checks], JSON_PRETTY_PRINT), "\n";
} finally {
    update_option('redaksi_id_settings', $previous);
}
