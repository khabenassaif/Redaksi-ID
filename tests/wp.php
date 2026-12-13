<?php
// Run in a fresh, disposable WordPress install with both plugin packages present.
if (PHP_SAPI !== 'cli') exit;
$_SERVER['HTTP_HOST']='localhost';
$_SERVER['SERVER_PROTOCOL']='HTTP/1.1';
require $argv[1].'/wp-load.php';
require_once ABSPATH.'wp-admin/includes/plugin.php';
use RedaksiID\Plugin;
function check($result,$msg) { if (!$result) throw new RuntimeException($msg); }
$activation=activate_plugin('redaksi-id/redaksi-id.php');
check(!is_wp_error($activation),'activation');
update_option('redaksi_id_settings',['mode'=>'redaksi','notice'=>'Tes <b>aman</b>', 'hosts'=>['api.example.test']]);
if (!shortcode_exists('redaksi_id_notice')) { echo "Run this script again after activation.\n"; exit; }
check(str_contains(do_shortcode('[redaksi_id_notice]'),'&lt;b&gt;'),'shortcode');
$url='https://api.openai.com/v1/chat/completions';
$sample='Kontak 0812-3456-7890, saya@example.test, NIK 3171015102990001';
$masked='Kontak [HP_1], [EMAIL_1], NIK [NIK_1]';
$payload=['messages'=>[['role'=>'user','content'=>$sample]]];
$raw=wp_json_encode($payload);
$expected=['messages'=>[['role'=>'user','content'=>$masked]]];
$sent='';
add_filter('pre_http_request',static function($pre,$args,$url) use (&$sent) {
    $sent=$args['body'];
    return ['headers'=>[],'response'=>['code'=>200,'message'=>'OK'],'body'=>is_string($sent)?$sent:wp_json_encode($sent),'cookies'=>[]];
},10,3);
foreach ([...Plugin::HOSTS,'api.example.test'] as $host) {
    $r=wp_remote_post("https://$host/path?key=synthetic-test",['body'=>$raw]);
    check(str_contains($sent,$masked) && json_decode($r['body'],true)===$expected,'round trip');
}
wp_remote_post('https://api.openai.com.example.test',['body'=>$raw]);
check($sent===$raw,'unlisted host');
$r=wp_remote_post($url,['body'=>'{"bad":']);
check(is_wp_error($r) && $sent==='','closed');
update_option('redaksi_id_settings',['mode'=>'monitor','confirm_monitor'=>true]);
wp_remote_post($url,['body'=>$raw]);
check($sent===$raw,'monitor');
wp_remote_post($url,['body'=>'{"bad":']);
check($sent==='{"bad":','open');
update_option('redaksi_id_settings',['mode'=>'redaksi']);
$one=apply_filters('http_request_args',['body'=>['text'=>'a@example.test'],'blocking'=>true],$url);
$two=apply_filters('http_request_args',['body'=>['text'=>'b@example.test'],'blocking'=>true],$url);
foreach (['b'=>$two,'a'=>$one] as $prefix=>$args) {
    $result=apply_filters('http_response',['body'=>'[EMAIL_1]'],$args,$url);
    check($result['body']==='[EMAIL_1]','masked response remains masked');
    check(apply_filters('http_response',['body'=>'[EMAIL_1]'],$args,$url)['body']==='[EMAIL_1]','map disposed');
}
require_once WP_PLUGIN_DIR.'/ai-engine/classes/engines/core.php';
require_once WP_PLUGIN_DIR.'/ai-engine/classes/engines/chatml.php';
require_once WP_PLUGIN_DIR.'/gpt3-ai-content-generator/classes/ai/http.php';
if (!defined('MWAI_TIMEOUT')) define('MWAI_TIMEOUT',5);
if (!defined('MWAI_SSL_VERIFY')) define('MWAI_SSL_VERIFY',true);
$engine=new Meow_MWAI_Engines_ChatML(new class {function get_option($k){return false;}},['type'=>'openai','apikey'=>'mock']);
$answer=$engine->execute('POST','/chat/completions',$payload);
check(str_contains($sent,$masked) && $answer===$expected,'AI Engine');
$answer=WPAICG\Core\AIPKit_HTTP_Request::request($url,['method'=>'POST','body'=>$raw]);
check(str_contains($sent,$masked) && json_decode($answer['body'],true)===$expected,'AI Puffer');
global $wpdb;
$rows=$wpdb->get_results("SELECT * FROM {$wpdb->prefix}redaksi_id_log");
check(count($rows)>=11,'log count');
foreach (['0812-','saya@','317101','synthetic-test','example.test/path','Kontak'] as $private) check(!str_contains(wp_json_encode($rows),$private),'private log');
$times=[];
for ($i=0;$i<500;$i++) {
    $t=hrtime(true);
    wp_remote_post($url,['body'=>$raw]);
    $times[]=(hrtime(true)-$t)/1e6;
}
sort($times);
echo "PASS. WordPress ".get_bloginfo('version').", PHP ".PHP_VERSION.", mock transport, 500 local round trips incl. DB, p95 ".round($times[474],3)." ms\n";
