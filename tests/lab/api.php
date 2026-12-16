<?php
// Isolated WordPress only: the developer API (PHP function, filter and REST endpoint).
if (PHP_SAPI !== 'cli') exit;
$_SERVER['HTTP_HOST'] = 'localhost';
require $argv[1].'/wp-load.php';
require_once ABSPATH.'wp-admin/includes/user.php';
if (wp_get_environment_type() !== 'local' || !defined('WP_HTTP_BLOCK_EXTERNAL') || !WP_HTTP_BLOCK_EXTERNAL) exit(2);
global $wpdb;
$table = $wpdb->prefix.'redaksi_id_log';
$checks = [];
function ok($name, $result) { global $checks; if (!$result) throw new RuntimeException($name); $checks[] = $name; }
$previous = get_option('redaksi_id_settings');
$rows = static fn() => (int) $wpdb->get_var("SELECT COUNT(*) FROM $table");
$text = 'Saya Budi Santoso, NIK 3273014508060001, HP 0812-3456-7890.';
try {
    update_option('redaksi_id_settings', ['mode' => 'redaksi', 'hosts' => [], 'notice' => 'Uji']);
    $before = $rows();

    // 1. PHP function.
    ok('php.exists', function_exists('redaksi_id_redact'));
    $r = redaksi_id_redact($text);
    ok('php.masked', $r['text'] === 'Saya [NAMA_1], NIK [NIK_1], HP [HP_1].' && $r['held'] === '');
    ok('php.counts', ($r['counts']['NIK'] ?? 0) === 1 && ($r['counts']['HP'] ?? 0) === 1 && ($r['counts']['NAMA'] ?? 0) === 1);
    ok('php.names_arg', str_contains(redaksi_id_redact('Saya Budi Santoso, mahasiswa', ['names' => false])['text'], 'Budi Santoso'));
    $held = redaksi_id_redact('Kode OTP saya: 482913');
    ok('php.held_fail_closed', $held['held'] === 'secret' && $held['text'] === null);
    ok('php.non_string', redaksi_id_redact('')['text'] === '');

    // 2. Filter: string in, string out; a held message becomes an empty string.
    ok('filter.masked', apply_filters('redaksi_id_redact', 'HP 0812-3456-7890') === 'HP [HP_1]');
    ok('filter.held_empty', apply_filters('redaksi_id_redact', 'Kode OTP saya: 482913') === '');
    ok('filter.non_string_untouched', apply_filters('redaksi_id_redact', ['a']) === ['a']);

    // 3. REST endpoint, only for signed-in users who can edit posts.
    $call = static function ($user, $body) {
        wp_set_current_user($user);
        $request = new WP_REST_Request('POST', '/redaksi-id/v1/redact');
        $request->set_header('content-type', 'application/json');
        $request->set_body(wp_json_encode($body));
        return rest_do_request($request);
    };
    ok('rest.route', isset(rest_get_server()->get_routes()['/redaksi-id/v1/redact']));
    ok('rest.anonymous_401', $call(0, ['text' => $text])->get_status() === 401);
    $subscriber = wp_insert_user(['user_login' => 'pelanggan_uji_'.wp_rand(), 'user_pass' => wp_generate_password(), 'role' => 'subscriber']);
    ok('rest.subscriber_403', $call($subscriber, ['text' => $text])->get_status() === 403);
    $res = $call(1, ['text' => $text]);
    ok('rest.admin_200', $res->get_status() === 200 && $res->get_data()['text'] === 'Saya [NAMA_1], NIK [NIK_1], HP [HP_1].');
    ok('rest.counts', ($res->get_data()['counts']['NIK'] ?? 0) === 1);
    $h = $call(1, ['text' => 'Kode OTP saya: 482913']);
    ok('rest.held', $h->get_status() === 200 && $h->get_data()['held'] === 'secret' && $h->get_data()['text'] === null && !str_contains(wp_json_encode($h->get_data()), '482913'));
    ok('rest.names_false', str_contains($call(1, ['text' => 'Saya Budi Santoso, mahasiswa', 'names' => false])->get_data()['text'], 'Budi Santoso'));
    ok('rest.missing_400', $call(1, [])->get_status() === 400);
    ok('rest.too_long_400', $call(1, ['text' => str_repeat('a', 65537)])->get_status() === 400);
    wp_delete_user($subscriber);

    // 4. Nothing is sent or written to the data flow log.
    ok('no_log_rows', $rows() === $before);
    echo json_encode(['scope' => 'local', 'wordpress' => get_bloginfo('version'), 'checks' => count($checks), 'passed' => $checks], JSON_PRETTY_PRINT), "\n";
} finally {
    update_option('redaksi_id_settings', $previous);
    wp_set_current_user(0);
}
