<?php
if(PHP_SAPI!=='cli') exit;
define('ABSPATH', __DIR__);
require __DIR__.'/../../plugin/redaksi-id/Filter.php';
use RedaksiID\Filter;
function verify_privacy($condition,$name){ if(!$condition)throw new RuntimeException($name); }
mt_srand(731);
for ($i=0;$i<2000;$i++) {
    $mail='lab'.$i.'@example.test';
    $phone='0812-'.mt_rand(1000,9999).'-'.sprintf('%04d',$i);
    $sensitive=$mail.' '.$phone.' '.$mail;
    $nested=(object)['prompt'=>$sensitive,'reference'=>'[EMAIL_1] [HP_1]','api_key'=>'fixture','empty'=>(object)[]];
    for($d=mt_rand(1,8);$d>0;$d--) $nested=($d%2?[$nested]:(object)['nested'=>$nested]);
    $raw=json_encode($nested);
    $filter=new Filter();
    $sent=$filter->body($raw);
    verify_privacy(!str_contains($sent,$phone)&&!str_contains($sent,$mail),'outbound');
    verify_privacy(substr_count($sent,'[EMAIL_2]')===2&&substr_count($sent,'[HP_2]')===1,'collision');
    verify_privacy($filter->counts()===['EMAIL'=>2,'HP'=>1],'metadata');
    verify_privacy($filter->body($sent,true)===$raw,'restore');
    verify_privacy((new Filter)->restore('[EMAIL_2]')==='[EMAIL_2]','isolation');
}
echo "2000 deterministic JSON round trips passed, five checks each.\n";
