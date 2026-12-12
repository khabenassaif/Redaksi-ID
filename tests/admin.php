<?php
if (PHP_SAPI !== 'cli') exit;
define('WP_ADMIN',true);
$_SERVER['HTTP_HOST']='localhost';
$_SERVER['REQUEST_URI']='/wp-admin/options-general.php?page=redaksi-id';
require $argv[1].'/wp-load.php';
require_once ABSPATH.'wp-admin/includes/admin.php';
wp_set_current_user(1);
ob_start();
RedaksiID\dashboard();
$page=ob_get_clean();
if (!str_contains($page,'_wpnonce') || !str_contains($page,'redaksi_id_save') || !str_contains($page,'api.openai.com') || str_contains($page,'saya@example.test')) throw new RuntimeException('admin');
echo "Admin page + data flow log passed\n";
if (!empty($argv[2])) {
    $_POST=['notice'=>'Pesan uji','hosts'=>"api.example.test\napi.example.test",'mode'=>$argv[2]];
    $_REQUEST=$_POST+['_wpnonce'=>wp_create_nonce('redaksi_id_save')];
    add_filter('wp_redirect',function($location) {
        $s=RedaksiID\Plugin::settings();
        global $wpdb;
        if ($s['hosts']!==['api.example.test'] || $s['mode']!==$_POST['mode'] || $wpdb->get_var("SELECT event FROM {$wpdb->prefix}redaksi_id_log ORDER BY id DESC LIMIT 1")!=='mode') throw new RuntimeException('settings');
        echo "Mode change and audit passed.\n";
        return false;
    });
    do_action('admin_post_redaksi_id_save');
}
