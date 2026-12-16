<?php
// Isolated WordPress only: unlabelled names, addresses and accounts through real AI plugin code paths.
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
$checks = [];
function ok($name, $result) { global $checks; if (!$result) throw new RuntimeException($name); $checks[] = $name; }
$previous = get_option('redaksi_id_settings');
$start = (int)$wpdb->get_var("SELECT MAX(id) FROM {$wpdb->prefix}redaksi_id_log");
$url = 'https://api.openai.com/v1/chat/completions';
$text = 'Saya Budi Santoso, tinggal di Jl. Merdeka No. 10 RT 02/RW 05. Transfer ke BCA 1234567890 a.n. Budi Santoso, WA +62 (812) 3456-7890.';
$masked = 'Saya [NAMA_1], tinggal di [ALAMAT_1]. Transfer ke BCA [REKENING_1] a.n. [NAMA_1], WA [HP_1].';
$noNames = 'Saya Budi Santoso, tinggal di [ALAMAT_1]. Transfer ke BCA [REKENING_1] a.n. Budi Santoso, WA [HP_1].';
$payload = ['messages' => [['role' => 'user', 'content' => $text]]];
$sent = '';
$reply = null;
add_filter('pre_http_request', static function ($pre, $args) use (&$sent, &$reply) {
    $sent = is_string($args['body']) ? $args['body'] : wp_json_encode($args['body']);
    return ['headers' => [], 'response' => ['code' => 200, 'message' => 'OK'], 'body' => $reply ?? $sent, 'cookies' => []];
}, 10, 2);
$content = static function () use (&$sent) { return json_decode($sent, true)['messages'][0]['content'] ?? null; };
try {
    update_option('redaksi_id_settings', ['mode' => 'redaksi', 'hosts' => [], 'notice' => 'Uji']);
    ok('default.names_on', Plugin::settings()['names'] === true);
    wp_remote_post($url, ['body' => wp_json_encode($payload)]);
    ok('wp_remote_post', $content() === $masked);

    require_once WP_PLUGIN_DIR.'/ai-engine/classes/engines/core.php';
    require_once WP_PLUGIN_DIR.'/ai-engine/classes/engines/chatml.php';
    if (!defined('MWAI_TIMEOUT')) define('MWAI_TIMEOUT', 5);
    if (!defined('MWAI_SSL_VERIFY')) define('MWAI_SSL_VERIFY', true);
    $engine = new Meow_MWAI_Engines_ChatML(new class { function get_option($k) { return false; } }, ['type' => 'openai', 'apikey' => 'mock']);
    $sent = '';
    $engine->execute('POST', '/chat/completions', $payload);
    ok('ai_engine', $content() === $masked);
    require_once WP_PLUGIN_DIR.'/gpt3-ai-content-generator/classes/ai/http.php';
    $sent = '';
    WPAICG\Core\AIPKit_HTTP_Request::request($url, ['method' => 'POST', 'body' => wp_json_encode($payload)]);
    ok('ai_puffer', $content() === $masked);

    // Replies keep the base filter only, so an answer about a person is not rewritten.
    $reply = wp_json_encode(['choices' => [['finish_reason' => 'stop', 'message' => ['role' => 'assistant', 'content' => 'Kemarin Budi Santoso datang ke kantor.']]]]);
    $r = wp_remote_post($url, ['body' => wp_json_encode($payload)]);
    ok('reply_untouched', !is_wp_error($r) && str_contains($r['body'], 'Kemarin Budi Santoso datang'));
    $reply = null;

    update_option('redaksi_id_settings', ['mode' => 'redaksi', 'hosts' => [], 'notice' => 'Uji', 'names' => false]);
    wp_remote_post($url, ['body' => wp_json_encode($payload)]);
    ok('names_off_keeps_other_types', $content() === $noNames);

    update_option('redaksi_id_settings', ['mode' => 'monitor', 'confirm_monitor' => true, 'hosts' => [], 'notice' => 'Uji']);
    wp_remote_post($url, ['body' => wp_json_encode($payload)]);
    ok('monitor_forwards_original', $content() === $text);

    // Admin form: the checkbox saves the setting and leaves an audit row without private data.
    update_option('redaksi_id_settings', ['mode' => 'redaksi', 'hosts' => [], 'notice' => 'Uji']);
    wp_set_current_user(1);
    $_POST = ['mode' => 'redaksi', 'notice' => 'Uji', 'hosts' => ''];
    $_REQUEST = $_POST + ['_wpnonce' => wp_create_nonce('redaksi_id_save')];
    // The save handler redirects and exits; stop it at the redirect so the checks can continue.
    add_filter('wp_redirect', static function () { throw new DomainException('redirect'); });
    $save = static function () { try { do_action('admin_post_redaksi_id_save'); } catch (DomainException $e) { return $e->getMessage() === 'redirect'; } return false; };
    ok('admin.saved', $save());
    ok('admin.unchecked_turns_off', Plugin::settings()['names'] === false);
    ok('admin.audit', $wpdb->get_var("SELECT event FROM {$wpdb->prefix}redaksi_id_log ORDER BY id DESC LIMIT 1") === 'name_policy');
    $_POST['names'] = '1';
    $_REQUEST = $_POST + ['_wpnonce' => wp_create_nonce('redaksi_id_save')];
    ok('admin.saved_again', $save());
    ok('admin.checked_turns_on', Plugin::settings()['names'] === true);
    ob_start();
    RedaksiID\dashboard();
    $page = ob_get_clean();
    ok('admin.checkbox_rendered', (bool) preg_match('/<input[^>]*name="names"[^>]*checked=/', $page));

    $rows = wp_json_encode($wpdb->get_results("SELECT * FROM {$wpdb->prefix}redaksi_id_log WHERE id > $start"));
    foreach (['Budi', 'Merdeka', '1234567890', '3456', 'Santoso'] as $private) ok("log.no_$private", !str_contains($rows, $private));
    ok('log.counts', str_contains($rows, 'NAMA') && str_contains($rows, 'ALAMAT') && str_contains($rows, 'REKENING'));
    echo json_encode(['scope' => 'local-mock', 'wordpress' => get_bloginfo('version'), 'checks' => count($checks), 'passed' => $checks], JSON_PRETTY_PRINT), "\n";
} finally {
    update_option('redaksi_id_settings', $previous);
}
