<?php
// Pipe the annotated synthetic cases from node tests/critical.cjs --fixtures.
if(PHP_SAPI!=='cli')exit;
$_SERVER['HTTP_HOST']='localhost';
$_SERVER['HTTPS']='on';
$_SERVER['REQUEST_URI']='/';
require $argv[1].'/wp-load.php';
if(wp_get_environment_type()!=='local'||!defined('WP_HTTP_BLOCK_EXTERNAL')||!WP_HTTP_BLOCK_EXTERNAL)exit(2);
use RedaksiID\Plugin;
use RedaksiID\Policy;
global $wpdb;
$prior=get_option('redaksi_id_settings');
$start=(int)$wpdb->get_var("SELECT MAX(id) FROM {$wpdb->prefix}redaksi_id_log");
$data=json_decode(stream_get_contents(STDIN),true,64,JSON_THROW_ON_ERROR);
$passed=[];
function rid_check($pass,$kind,$id){
    global $passed;
    if(!$pass)throw new RuntimeException($kind.' #'.$id);
    $passed[$kind]=1+($passed[$kind]??0);
}
function rid_args($body){
    return apply_filters('http_request_args',['body'=>wp_json_encode($body),'headers'=>['Content-Type'=>'application/json'],'blocking'=>true],'https://generativelanguage.googleapis.com/mock');
}
function rid_held($a){return $a['body']===''&&$a['headers']===[]&&is_wp_error(apply_filters('pre_http_request',false,$a,'https://generativelanguage.googleapis.com/mock'));}
function rid_answer($a,$body){
    $r=apply_filters('http_response',['body'=>wp_json_encode($body),'response'=>['code'=>200]],$a,'https://generativelanguage.googleapis.com/mock');
    return is_wp_error($r)?null:json_decode($r['body'],true);
}
try{
    update_option('redaksi_id_settings',['mode'=>'redaksi']);
    if(count($data['cases'])!==64)throw new RuntimeException('fixtures');
    $basic=rid_args(['prompt'=>'Halo']);
    $types=[];
    foreach($data['cases'] as $i=>[$text,$type,$value]){
        $expected=$type?str_replace($value,'['.$type.'_1]',$text):$text;
        if($type)$types[$type]=true;
        $a=rid_args(['contents'=>[['role'=>'user','parts'=>[['text'=>$text]]]]]);
        rid_check((json_decode($a['body'],true)['contents'][0]['parts'][0]['text']??null)===$expected,'request',$i);
        $r=rid_answer($basic,['candidates'=>[['content'=>['parts'=>[['text'=>$text]]]]]]);
        rid_check(($r['candidates'][0]['content']['parts'][0]['text']??null)===$expected,'reply',$i);
    }
    foreach($data['mixed'] as $i=>[$line,$expected]){
        $a=rid_args(['messages'=>[['role'=>'user','content'=>$line]]]);
        rid_check((json_decode($a['body'],true)['messages'][0]['content']??null)===$expected,'mixed',$i);
        rid_check((rid_answer($basic,['output_text'=>$line])['output_text']??null)===$expected,'mixed_reply',$i);
    }
    foreach($data['hold'] as $i=>$text){
        rid_check(rid_held(rid_args(['prompt'=>$text])),'secret_input',$i);
        rid_check(rid_answer($basic,['choices'=>[['message'=>['content'=>$text]]]])===null,'secret_reply',$i);
    }
    foreach($data['ordinary'] as $i=>$text)rid_check((json_decode(rid_args(['prompt'=>$text])['body'],true)['prompt']??null)===$text,'ordinary',$i);
    foreach(['otp','pin','CVV','cvc','password','kunci_api','apiKey','session_id','accessToken','client_secret','refresh-token','private_key'] as $i=>$k){
        $q=['profile'=>[$k=>($i<4?123:'synthetic')]];
        rid_check(rid_held(rid_args($q)),'field_hold',$i);
        rid_check(rid_answer($basic,$q)===null,'field_reply_hold',$i);
    }
    $fields=['no_KK'=>'KK','passportNumber'=>'PASPOR','nomorSIM'=>'SIM','nisn'=>'NISN','nim'=>'NIM','date_of_birth'=>'LAHIR','namaPasien'=>'NAMA','alamat'=>'ALAMAT','no-rekening'=>'REKENING','virtual_account'=>'VA','bpjs'=>'BPJS','noRM'=>'RM','diagnosis'=>'DIAGNOSIS'];
    foreach($fields as $field=>$type){
        $body=['form'=>[[$field=>['marker_lokal_99',7654321]]]];
        $masked=['form'=>[[$field=>['['.$type.'_1]','['.$type.'_2]']]]];
        rid_check(json_decode(rid_args($body)['body'],true)===$masked,'typed_input',$field);
        rid_check(rid_answer($basic,$body)===$masked,'typed_reply',$field);
    }
    $rows=$wpdb->get_results("SELECT * FROM {$wpdb->prefix}redaksi_id_log WHERE id > $start");
    $json=wp_json_encode($rows);
    foreach(['marker_lokal','7654321','contoh12345','Sari Contoh','Pasien Uji','Kota Uji','Kondisi fiktif','OTP:','X0000001','[NAMA_'] as $i=>$v)
        rid_check(!str_contains($json,$v),'log_absence',$i);
    foreach($types as $t=>$_)rid_check(str_contains($json,$t),'log_category',$t);
    update_option('redaksi_id_settings',['mode'=>'redaksi','restore_contact'=>true]);
    foreach($data['cases'] as $i=>[$line,$type,$value]){
        if(!$type)continue;
        $a=rid_args(['messages'=>[['role'=>'user','content'=>$line]]]);
        $sent=json_decode($a['body'],true)['messages'][0]['content']??'';
        preg_match('/\['.$type.'_\d+_[a-p]{32}\]/',$sent,$m);
        $token=$m[0]??'';
        $r=rid_answer($a,['choices'=>[['finish_reason'=>'stop','message'=>['role'=>'assistant','content'=>$token]]]]);
        rid_check($token!==''&&!str_contains($sent,$value)&&($r['choices'][0]['message']['content']??null)===$token,'no_recovery',$i);
    }
    echo wp_json_encode(['version'=>'0.2.0','scope'=>'isolated WordPress with synthetic HTTP responses','wordpress'=>get_bloginfo('version'),'php'=>PHP_VERSION,'types'=>count(Policy::TYPES),'added'=>array_keys($types),'passed'=>array_sum($passed),'checks'=>$passed,'audit_rows_reviewed'=>count($rows)],JSON_PRETTY_PRINT),"\n";
}finally{update_option('redaksi_id_settings',$prior);}
