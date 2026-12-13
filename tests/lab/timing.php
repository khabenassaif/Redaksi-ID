<?php
// Run on an isolated local installation. Alternate order to limit warm-cache bias.
if(PHP_SAPI!=='cli') exit;
$_SERVER['HTTP_HOST']='localhost';
$_SERVER['HTTPS']='on';
$_SERVER['REQUEST_URI']='/';
require $argv[1].'/wp-load.php';
if (wp_get_environment_type()!=='local'||!defined('WP_HTTP_BLOCK_EXTERNAL')||!WP_HTTP_BLOCK_EXTERNAL)exit(2);
use RedaksiID\Plugin;
$prior=Plugin::settings();
update_option('redaksi_id_settings',['mode'=>'redaksi']);
global $wpdb;
$start=(int)$wpdb->get_var("SELECT MAX(id) FROM {$wpdb->prefix}redaksi_id_log");
$sentinel='latency-probe@example.test';
$body=wp_json_encode(['messages'=>[['role'=>'user','content'=>'Tes '.$sentinel.' 0812-3456-7890 3171015102990001']]]);
$filtered=false;
add_filter('pre_http_request',static function($pre,$args)use(&$filtered){
    $filtered=str_contains($args['body'],'[EMAIL_1]') && str_contains($args['body'],'[HP_1]') && str_contains($args['body'],'[NIK_1]');
    return ['body'=>$args['body'],'headers'=>[],'cookies'=>[],'response'=>['code'=>200,'message'=>'OK']];
},10,2);
function travel($on){
    global $body,$filtered;
    $hooks=[['http_request_args','request',PHP_INT_MAX],['pre_http_request','before',PHP_INT_MAX],
            ['http_response','response',1],['http_api_debug','cleanup',10]];
    if(!$on)foreach($hooks as [$hook,$method,$priority]) remove_filter($hook,[Plugin::class,$method],$priority);
    try {
        $t=hrtime(true);
        $r=wp_remote_post('https://api.openai.com/mock',['body'=>$body]);
        $ms=(hrtime(true)-$t)/1e6;
        if($filtered!==$on||is_wp_error($r)||($on ? (!str_contains($r['body'],'[EMAIL_1]')||str_contains($r['body'],'@example.test')) : $r['body']!==$body))throw new RuntimeException('invalid pair');
        return $ms;
    }finally{
        if(!$on)foreach($hooks as [$hook,$method,$priority]) add_filter($hook,[Plugin::class,$method],$priority,$method==='cleanup'?4:2);
    }
}
function percentile($values,$q){sort($values);return round($values[(int)ceil(count($values)*$q)-1],4);}
$off=$on=$delta=[];
try{
    for($i=-20;$i<500;$i++){
        if($i%2){$a=travel(false);$b=travel(true);}else{$b=travel(true);$a=travel(false);}
        if($i<0)continue;
        $off[]=$a;$on[]=$b;$delta[]=$b-$a;
    }
}finally{update_option('redaksi_id_settings',$prior);}
$logs=$wpdb->get_results("SELECT * FROM {$wpdb->prefix}redaksi_id_log WHERE id > $start");
if(count($logs)!==520)throw new RuntimeException('missing log rows');
$leaks=0;
foreach($logs as $row){
    foreach([$sentinel,'0812-3456-7890','3171015102990001','[EMAIL_1]','messages'] as $s)
        if(str_contains(wp_json_encode($row),$s))$leaks++;
}
echo json_encode(['wordpress'=>get_bloginfo('version'),'php'=>PHP_VERSION,'pairs'=>count($off),
  'warmup'=>20,'p95_off_ms'=>percentile($off,.95),'p95_on_ms'=>percentile($on,.95),
  'p50_delta_ms'=>percentile($delta,.5),'p95_delta_ms'=>percentile($delta,.95),
  'log_rows'=>count($logs),'private_matches'=>$leaks,'transport'=>'mock'],JSON_PRETTY_PRINT),"\n";
if($leaks)exit(1);
