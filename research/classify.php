<?php
if(PHP_SAPI!=='cli') exit;
define('ABSPATH', __DIR__);
require ($argv[1] ?? __DIR__.'/../plugin/redaksi-id').'/Filter.php';
foreach(json_decode(stream_get_contents(STDIN),true,128,JSON_THROW_ON_ERROR) as $line){
    $filter=new RedaksiID\Filter;
    $masked=$filter->redact($line);
    if($filter->restore($masked)!==$line) throw new RuntimeException('Restoration mismatch');
    echo json_encode([array_key_first($filter->counts())??'NONE',$masked],JSON_THROW_ON_ERROR),"\n";
}
