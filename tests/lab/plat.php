<?php
// Isolated WordPress only: vehicle plates in requests, JSON fields, replies, the self-test and the log.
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
$start = (int) $wpdb->get_var("SELECT MAX(id) FROM $table");
$url = 'https://api.openai.com/v1/chat/completions';
$sent = $reply = null;
add_filter('pre_http_request', static function ($pre, $args) use (&$sent, &$reply) {
    $sent = $args['body'];
    return ['headers' => [], 'response' => ['code' => 200, 'message' => 'OK'], 'body' => $reply ?? '{"ok":true}', 'cookies' => []];
}, 10, 2);
$chat = static fn($text, $extra = []) => wp_json_encode(['messages' => [['role' => 'user', 'content' => $text]]] + $extra);
try {
    update_option('redaksi_id_settings', ['mode' => 'redaksi', 'hosts' => [], 'notice' => 'Uji']);
    wp_remote_post($url, ['body' => $chat('Nopol: B 1234 XYZ; mobil Avanza putih D 4321 AB', ['nomor_polisi' => 'L 77 QQ', 'licensePlate' => 'AB 8 CD'])]);
    $body = json_decode((string) $sent, true);
    ok('request.text', preg_match('/^Nopol: \[PLAT_1\]; mobil Avanza putih \[PLAT_2\]$/', $body['messages'][0]['content']) === 1);
    ok('request.fields', $body['nomor_polisi'] === '[PLAT_3]' && $body['licensePlate'] === '[PLAT_4]');

    wp_remote_post($url, ['body' => $chat('Motor CB 150 R dan plat A36')]);
    ok('request.controls', json_decode((string) $sent, true)['messages'][0]['content'] === 'Motor CB 150 R dan plat A36');

    $reply = wp_json_encode(['choices' => [['finish_reason' => 'stop', 'message' => ['role' => 'assistant', 'content' => 'Nopol: B 1234 XYZ']]]]);
    $answer = wp_remote_post($url, ['body' => $chat('Halo')]);
    ok('reply.masked', str_contains(wp_remote_retrieve_body($answer), '[PLAT_1]') && !str_contains(wp_remote_retrieve_body($answer), '1234'));
    $reply = null;

    ok('self_test', Plugin::inspect('Plat nomor: B 1234 XYZ', true)['output'] === 'Plat nomor: [PLAT_1]');
    ok('api', redaksi_id_redact('Plat nomor: B 1234 XYZ')['counts'] === ['PLAT' => 1]);

    $rows = wp_json_encode($wpdb->get_results("SELECT * FROM $table WHERE id > $start"));
    ok('log.counts', str_contains($rows, 'PLAT'));
    foreach (['1234', '4321', 'XYZ', 'QQ'] as $private) ok("log.no_$private", !str_contains($rows, $private));
    echo json_encode(['scope' => 'local-mock', 'wordpress' => get_bloginfo('version'), 'checks' => count($checks), 'passed' => $checks], JSON_PRETTY_PRINT), "\n";
} finally {
    update_option('redaksi_id_settings', $previous);
}
