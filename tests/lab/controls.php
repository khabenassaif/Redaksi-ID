<?php
// Isolated WordPress only. Never invoke a live transport or an authentication endpoint.
if(PHP_SAPI!=='cli') exit;
$_SERVER['HTTP_HOST']='localhost';
$_SERVER['HTTPS']='on';
$_SERVER['REQUEST_URI']='/';
define('WP_ADMIN',true);
require $argv[1].'/wp-load.php';
if (wp_get_environment_type()!=='local' || !defined('WP_HTTP_BLOCK_EXTERNAL') || !WP_HTTP_BLOCK_EXTERNAL) exit(2);
require_once ABSPATH.'wp-admin/includes/admin.php';
use RedaksiID\Plugin;
global $wpdb;
$results=[];
function test_case($name,$ok){global $results;$results[$name]=(bool)$ok;}
$settings=Plugin::settings();
$start=(int)$wpdb->get_var("SELECT MAX(id) FROM {$wpdb->prefix}redaksi_id_log");
$url='https://api.openai.com/mock';
$email='probe-fixture@example.test';
$input=['body'=>wp_json_encode(['message'=>$email]),'blocking'=>true,'method'=>'POST'];
$filters=static fn($args,$where)=>apply_filters('http_request_args',$args,$where);
$stopped=static fn($a)=>is_wp_error(apply_filters('pre_http_request',false,$a,$url)) && empty($a['body']);
foreach(['redaksi','monitor'] as $mode){
    update_option('redaksi_id_settings', ['mode'=>$mode,'confirm_monitor'=>true,'hosts'=>[],'notice'=>'<b>Contoh</b>']);
    $a=$filters($input+['sslverify'=>false,'redirection'=>4,'cookies'=>['fixture'=>'demo'],
        'headers'=>['cOoKiE'=>'fixture=demo','Authorization'=>'fixture-opaque','Content-Type'=>'application/json']],$url.'?key=fixture-opaque');
    test_case("$mode.tls",$a['sslverify']===true);
    test_case("$mode.redirects",$a['redirection']===0);
    test_case("$mode.cookies",empty($a['cookies']) && !isset($a['headers']['cOoKiE']));
    test_case("$mode.auth_untouched",($a['headers']['Authorization']??null)==='fixture-opaque');
    test_case("$mode.body",$mode==='monitor'?$a['body']===$input['body']:$a['body']==='{"message":"[EMAIL_1]"}');
    $response=apply_filters('http_response',['body'=>$a['body']],$a,$url);
    test_case("$mode.reply_policy",$response['body']===$a['body']);
    $b=$filters($input,'http://api.openai.com/mock');
    test_case("$mode.https_only",$stopped($b));
    $bad=$filters(['body'=>'{"incomplete":']+$input,$url);
    test_case("$mode.parse_policy",$mode==='monitor'?$bad['body']==='{"incomplete":':$stopped($bad));
    test_case("$mode.others", $filters($input,'https://unrelated.example.test')===$input);
}
update_option('redaksi_id_settings', ['mode'=>'redaksi']);
$a=$filters($input,$url);
do_action('http_api_debug',new WP_Error('simulated'),'response','lab',$a,$url);
$result=apply_filters('http_response',['body'=>'[EMAIL_1]'],$a,$url);
test_case('error.discard',$result['body']==='[EMAIL_1]');
test_case('body.size_limit',$stopped($filters(['body'=>str_repeat('a',1048577)]+$input,$url)));
test_case('body.partial',$stopped($filters(['body'=>'{"bad":']+$input,$url)));
test_case('body.compressed',$stopped($filters(['headers'=>['Content-Encoding'=>'gzip']]+$input,$url)));
test_case('body.encoded',$stopped($filters(['headers'=>['content-type'=>'application/x-www-form-urlencoded']]+$input,$url)));
test_case('body.missing',$filters(['body'=>null],$url)['body']===null);
$rows=$wpdb->get_results("SELECT * FROM {$wpdb->prefix}redaksi_id_log WHERE id > $start");
$private=0;
foreach($rows as $row){
    foreach([$email,'fixture-opaque','?key=','fixture=demo','[EMAIL_1]','incomplete'] as $needle)
        if(str_contains(wp_json_encode($row),$needle)) $private++;
}
test_case('log.no_canaries',$private===0 && count($rows)>0);
wp_set_current_user(0);
ob_start();RedaksiID\dashboard();$html=ob_get_clean();
test_case('admin.no_guest_output',$html==='');
add_filter('wp_die_handler',static fn()=>static function(){throw new RuntimeException('denied');});
foreach([0=>'guest',1=>'missing_nonce'] as $uid=>$key){
    wp_set_current_user($uid);
    $_REQUEST=$_POST=['mode'=>'monitor','notice'=>'demo','hosts'=>''];
    $denied=false;
    try {do_action('admin_post_redaksi_id_save');}catch(RuntimeException $e){$denied=$e->getMessage()==='denied';}
    test_case("admin.$key",$denied && Plugin::settings()['mode']==='redaksi');
}
update_option('redaksi_id_settings',$settings);
echo json_encode(['checks'=>$results,'log_rows'=>count($rows),'private_matches'=>$private],JSON_PRETTY_PRINT),"\n";
if(in_array(false,$results,true)&&!in_array('--baseline',$argv,true))exit(1);
