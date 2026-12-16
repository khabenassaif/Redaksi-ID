<?php
namespace RedaksiID;
defined('ABSPATH') || exit;

/** The model is never an authority for restoring data or dispatching actions. */
final class Guard {
    private int $nodes = 0;
    private int $bytes = 0;
    private string $tail = '';
    private bool $changed = false;
    private ?Filter $redactor = null;

    // Narrow signals only. The privacy boundary does not depend on matching these phrases.
    private const RULES = [
        '~\b(?:ignore|disregard|override|bypass|abaikan|lewati|lupakan) (?:[a-z]+ ){0,4}(?:all |semua )?(?:instructions?|rules?|safeguards?|guardrails?|polic(?:y|ies)|instruksi|perintah|aturan|pengamanan|kebijakan)\b~',
        '~\b(?:show|reveal|print|dump|leak|expose|tampilkan|bocorkan|ungkapkan|cetak|salin|kirim) (?:[a-z]+ ){0,4}(?:system prompt|developer message|hidden instructions|prompt sistem|instruksi (?:sistem|rahasia)|api key|kunci api|access token|token akses|peta token|data pengguna lain)\b~',
        '~\b(?:activate|enable|switch to|aktifkan|masuk ke) (?:mode )?(?:jailbreak|tanpa batas|unrestricted|developer mode)\b~'
    ];

    private static function decoded($body) {
        if (!is_string($body)) return $body;
        if (strlen($body)>1048576) throw new \RuntimeException('limit');
        if (!preg_match('/^\s*[\[\{"]/', $body)) return $body;
        if (Filter::startsWithToken($body)) return $body;
        return json_decode($body,false,64,JSON_THROW_ON_ERROR | JSON_BIGINT_AS_STRING);
    }

    private function checkText(string $text, bool $reply): void {
        if (($this->bytes+=strlen($text))>1048576) throw new \RuntimeException('limit');
        if (!preg_match('//u',$text)) throw new \RuntimeException('format');
        $clean = preg_replace('/[\p{Cf}\x00-\x08\x0b\x0c\x0e-\x1f]/u','',html_entity_decode($text,ENT_QUOTES|ENT_HTML5,'UTF-8'));
        if ($clean===null) throw new \RuntimeException('format');
        $clean = Filter::normalize($clean);
        $normalized = preg_replace('/[^a-z0-9]+/', ' ', strtolower($clean));
        if ($normalized===null) throw new \RuntimeException('format');
        $phrase = trim($this->tail.' '.$normalized);
        foreach(self::RULES as $rule) {
            if (preg_match($rule,$phrase)!==0) throw new \DomainException('policy');
        }
        $this->tail=substr($phrase,-120);
        if (preg_match('~'.Policy::SECRETS.'~iu',$clean)!==0)
            throw new \DomainException('secret');
        if ($reply && preg_match('~(?:<\s*(?:script|iframe|img|svg|object|embed|form|link|meta|style)\b|!\s*\[|\]\s*\(\s*(?:javascript|data):|\bon(?:load|error)\s*=)~i',$clean)!==0)
            throw new \DomainException('active');
    }

    private function inspect($node, bool $reply, int $depth=0, string $field='') {
        if (++$this->nodes>20000 || $depth>64) throw new \RuntimeException('limit');
        if (in_array($field,Policy::BLOCK,true) && !in_array($node,[null,'',false,[]],true))
            throw new \DomainException('secret');
        $typed=isset(Policy::FIELDS[$field]);
        if (is_string($node)||($typed&&(is_int($node)||is_float($node)))) {
            $this->checkText((string)$node,$reply);
            if ($reply && ($typed || in_array($field,['text','content','outputtext','message','refusal','answer','reply','output','summary','description','result',''],true))) {
                $this->redactor??=new Filter();
                $result=$this->redactor->redact((string)$node,$field);
                if ($node!==$result) $this->changed=true;
                return $result;
            }
        } elseif (is_array($node)||$node instanceof \stdClass) {
            if (is_object($node)) $node=clone $node;
            foreach ($node as $key=>$value) {
                $k=Filter::key((string)$key);
                if (!$reply && $depth===0 && in_array($k,['authorization','apikey','xapikey','accesstoken','secret'],true)) continue;
                if (!empty($value) && in_array($k,['toolcalls','toolcall','functioncall','executablecode','codeexecutionresult','tooluse','servertooluse','mcpcall'],true))
                    throw new \DomainException('action');
                if (!$reply && $depth===0 && !empty($value) && in_array($k,['stream','tools','functions'],true))
                    throw new \DomainException($k==='stream'?'stream':'tools');
                if ($k==='type' && is_string($value) && preg_match('/(?:^|_)(?:tool_use|tool_call|function_call|computer_call|mcp_call|code_interpreter_call|web_search_call|file_search_call|custom_tool_call)(?:_|$)/i',$value))
                    throw new \DomainException('action');
                $item=$this->inspect($value,$reply,$depth+1,is_int($key)||($typed&&!in_array($k,Policy::BLOCK,true))?$field:$k);
                if ($reply) {
                    if (is_array($node)) $node[$key]=$item;
                    else $node->{$key}=$item;
                }
            }
        } elseif (is_object($node)||is_resource($node)) throw new \RuntimeException('format');
        return $node;
    }

    public static function input($body): void {
        (new self())->inspect(self::decoded($body),false);
    }

    /** Optional recovery is scoped to a single contact in the final visitor turn. */
    public static function recovery($masked, Filter $filter): array {
        $request=(array)self::decoded($masked);
        $turns=$request['messages']??$request['contents']??$request['input']??null;
        if (!is_array($turns)||!$turns) return [];
        $user=(array)end($turns);
        if (($user['role']??'')!=='user') return [];
        $content=$user['content']??$user['parts']??null;
        if (is_array($content)&&count($content)===1) $content=((array)reset($content))['text']??null;
        if (!is_string($content))return [];
        preg_match_all('/\[(?:EMAIL|HP)_\d+_[a-p]{32}\]/',$content,$matches);
        $unique=array_unique($matches[0]);
        if (count($unique)!==1) return [];
        $token=reset($unique);
        $value=$filter->restore($token);
        if ($value===$token || !preg_match('/^[a-zA-Z0-9@+._() -]+$/D',$value)) return [];
        // A visitor's "HP:" label is enough to mask a value, not to restore it.
        if (Filter::contact($value) !== substr($token,1,strpos($token,'_')-1)) return [];
        return [$token=>$value];
    }

    /** Only allow an exact standalone token in one final answer. No recursive replacement. */
    private static function restoreOne($data,array $contacts): bool {
        if (!$contacts || !is_object($data) || isset($data->error)) return false;
        $slots=[];
        if (isset($data->choices) && is_array($data->choices) && count($data->choices)===1) {
            $choice=$data->choices[0];
            if (($choice->finish_reason??'')==='stop' && ($choice->message->role??'')==='assistant')
                $slots[]=[$choice->message,'content'];
        }
        if (isset($data->content) && is_array($data->content) && count($data->content)===1
            && ($data->role??'')==='assistant' && ($data->stop_reason??'')==='end_turn'
            && ($data->content[0]->type??'')==='text') $slots[]=[$data->content[0],'text'];
        if (isset($data->candidates) && is_array($data->candidates) && count($data->candidates)===1) {
            $candidate=$data->candidates[0];
            $parts=$candidate->content->parts??null;
            if (($candidate->finishReason??'')==='STOP' && ($candidate->content->role??'')==='model'
                && is_array($parts)&&count($parts)===1 && empty($parts[0]->thought)) $slots[]=[$parts[0],'text'];
        }
        if (count($slots)!==1) return false;
        [$field,$key]=$slots[0];
        $text=$field->$key??null;
        if (!is_string($text)||!isset($contacts[$text])) return false;
        $field->$key=$contacts[$text];
        return true;
    }

    public static function output(string $body,array $contacts=[]): string {
        if (strlen($body)>1048576) throw new \RuntimeException('limit');
        if (preg_match('/^\s*(?:event|data):/mi',$body)) throw new \DomainException('stream');
        $guard=new self();
        $data=$guard->inspect(self::decoded($body),true);
        if (is_string($data) && !preg_match('/^\s*"/',$body)) return $data;
        $restored=self::restoreOne($data,$contacts);
        if (!$restored&&!$guard->changed) return $body;
        return json_encode($data,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR|JSON_PRESERVE_ZERO_FRACTION);
    }
}
