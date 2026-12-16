<?php
namespace RedaksiID;
defined('ABSPATH') || exit;
require_once __DIR__.'/Policy.php';
require_once __DIR__.'/People.php';

/** The map never enters the WordPress options, request arguments or audit log. */
final class Filter {
    private const PATTERN = <<<'REGEX'
  (?<![\w.+%-])[\w.!#$%&'*+/=?^`{|}\~-]+@(?:[\w-]+\.)+[a-z]{2,63}(?![\w-])
 |(?<!\d)(?:\d{2,3}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3})(?!\d)
 |(?<![\d+])(?:\d{15,16})(?!\d)
 |(?<![\d+])(?:\d{6}-\d{6}-\d{4}|\d{2}[ ]\d{3}[ ]\d{3}[ ]\d[ ]\d{3}[ ]\d{3}|\d{4}[ .-]\d{4}[ .-]\d{4}[ .-]\d{4}(?:[ -]\d{3})?|\d{4}[ -]\d{6}[ -]\d{5}|\d{17,19}|\d{13,14})(?!\d)
 |(?<![\d+])(?:(?:\+?62[ -]?8|08)(?:[ .-]?\d){8,12}|\(08\d{2}\)(?:[ -]?\d){6,10}|(?:\+62|62|\(\+62\))[ -]?(?:\(8\d{1,3}\)|8)(?:[ .-]?\d){7,11})(?!\d)
REGEX;
    private static array $regions;
    private string $suffix = '';

    private bool $people;
    private ?string $labels = null;
    private array $fields = [];

    /**
     * $people adds the unlabelled name pass (cue words and the context model) to free text.
     * $custom holds the site owner's extra 'labels' (literal text, never a pattern) and normalized JSON 'fields'.
     */
    public function __construct(bool $scoped = false, bool $people = false, array $custom = []) {
        $this->people = $people;
        $labels = [];
        foreach ((array) ($custom['labels'] ?? []) as $label) {
            $words = preg_split('/[ _-]+/u', trim((string) $label), -1, PREG_SPLIT_NO_EMPTY);
            if ($words) $labels[] = implode('[ _-]+', array_map(static fn($w) => preg_quote($w, '~'), $words));
        }
        // The whole value up to the next semicolon or line break, at any length. It is skipped only
        // when an earlier pass already turned the entire value into one token.
        if ($labels) $this->labels = '~(?<![\p{L}\p{N}_])((?:'.implode('|', $labels).')[ \t]*[:=][ \t]*+)(?!\[[A-Z]+_\d+(?:_[a-p]{32})?\][ \t]*(?:[;\r\n]|$))([^\r\n;]*[^\s;])~iu';
        foreach ((array) ($custom['fields'] ?? []) as $field) $this->fields[self::key((string) $field)] = 'KUSTOM';
        if ($scoped) $this->suffix = '_' . strtr(bin2hex(random_bytes(16)),'0123456789','ghijklmnop');
    }
    private array $next = [];
    private array $lookup = [];
    private array $values = [];
    private array $reserved = [];
    private array $counts = [];
    private int $nodes = 0;
    private int $bytes = 0;

    private static function nik(string $digits): bool {
        if (strlen($digits) !== 16) return false;
        self::$regions ??= require __DIR__ . '/regions.php';
        if (!isset(self::$regions[substr($digits, 0, 6)])) return false;
        $day = (int) substr($digits, 6, 2);
        if ($day > 40) $day -= 40;
        return checkdate((int) substr($digits, 8, 2), $day, 2000 + (int) substr($digits, 10, 2));
    }

    private static function luhn(string $digits): bool {
        if (strlen($digits) < 13 || strlen($digits) > 19 || !preg_match('/^[2-6]/', $digits)) return false;
        $sum = 0;
        $double = false;
        for ($i = strlen($digits)-1; $i >= 0; --$i) {
            $n = (int) $digits[$i];
            if ($double) $n *= 2;
            $sum += $n > 9 ? $n - 9 : $n;
            $double = !$double;
        }
        return $sum % 10 === 0;
    }

    private static function type(string $value, string $before): ?string {
        if (str_contains($value, '@')) return filter_var($value, FILTER_VALIDATE_EMAIL) ? 'EMAIL' : null;
        $digits = preg_replace('/\D/', '', $value);
        $length = strlen($digits);
        $tax = in_array($length, [15,16], true);
        if ($tax && (preg_match('/^\d{2,3}\.\d{3}\./D',$value) || preg_match('/\bNPWP\s*[:#=-]?\s*$/i', $before))) return 'NPWP';
        if (preg_match('/^(?:(?:\+?62[ -]?8|08)(?:[ .-]?\d){8,12}|\(08\d{2}\)(?:[ -]?\d){6,10}|(?:\+62|62|\(\+62\))[ -]?(?:\(8\d{1,3}\)|8)(?:[ .-]?\d){7,11})$/D', $value)) return 'HP';
        if (self::nik($digits)) return 'NIK';
        if (self::luhn($digits)) return 'KARTU';
        return $tax && ctype_digit($value) ? 'NPWP' : null;
    }

    /** 'EMAIL' or 'HP' when the value itself is a contact, whatever label the writer put before it. */
    public static function contact(string $value): ?string {
        $type = self::type($value, '');
        return in_array($type, ['EMAIL','HP'], true) ? $type : null;
    }

    public static function normalize(string $text): string {
        $clean=preg_replace('/[\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2060}-\x{206F}\x{FEFF}]/u','',$text);
        if ($clean===null) throw new \RuntimeException('unicode');
        return strtr($clean,['０'=>'0','１'=>'1','２'=>'2','３'=>'3','４'=>'4','５'=>'5','６'=>'6','７'=>'7','８'=>'8','９'=>'9']);
    }
    public static function key(string $key): string {
        return strtolower(str_replace(['_','-',' ','.'],'', self::normalize($key)));
    }
    public static function startsWithToken(string $text): bool {
        // KUSTOM tokens are never restored and never start a body Redaksi-ID wrote, so they do not make a body plain text.
        return preg_match('/^\s*\[(?:'.implode('|',array_diff(Policy::TYPES,['KUSTOM'])).')_\d+(?:_[a-p]{32})?\]/i',$text)===1;
    }
    public function reserve(string $text): void {
        if (preg_match_all('/\[[A-Z]+_\d+(?:_[a-p]{32})?\]/i',$text,$m)===false) throw new \RuntimeException('tokens');
        foreach ($m[0] as $v) $this->reserved[strtoupper($v)] = true;
    }

    private function token(string $type,string $value): string {
        $this->counts[$type]=1+($this->counts[$type]??0);
        $key=$type.':'.$value;
        if(isset($this->lookup[$key]))return $this->lookup[$key];
        do {
            $id=$this->next[$type]=1+($this->next[$type]??0);
            $token="[{$type}_{$id}{$this->suffix}]";
        }while(isset($this->reserved[strtoupper($token)]));
        $this->values[$token]=$value;
        return $this->lookup[$key]=$token;
    }
    public function redact(string $text,string $field=''): string {
        $text=self::normalize($text);
        $this->reserve($text);
        $typed=$this->field($field);
        if($typed && trim($text)!=='' && !preg_match('/^\[[A-Z]+_\d+(?:_[a-p]{32})?\]$/D',$text))
            return $this->token($typed,$text);
        // A specific label wins over a coincidental length, region code or checksum.
        $out=preg_replace_callback('~'.Policy::CONTEXT.'|(?x:'.self::PATTERN.')~iu',function($parts)use($text){
            [$whole,$pos]=$parts[0];
            foreach($parts as $key=>[$value,$offset]){
                if(!is_string($key)||$offset<0)continue;
                $clean=rtrim($value);
                if($clean==='')return $whole;
                return substr($whole,0,$offset-$pos).$this->token(explode('_',$key)[0],$clean).substr($value,strlen($clean));
            }
            $type=self::type($whole,substr($text,max(0,$pos-24),min(24,$pos)));
            return $type?$this->token($type,$whole):$whole;
        },$text,-1,$unused,PREG_OFFSET_CAPTURE);
        if($out===null)throw new \RuntimeException('regex');
        if($this->labels){
            $out=preg_replace_callback($this->labels,fn($m)=>preg_match('/^\s*\[[A-Z]+_\d+(?:_[a-p]{32})?\]\s*$/Di',$m[2])?$m[0]:$m[1].$this->token('KUSTOM',$m[2]),$out);
            if($out===null)throw new \RuntimeException('regex');
        }
        return $this->people?$this->names($out):$out;
    }
    /** Type of a known sensitive JSON field: built-in first, then the site owner's own fields. */
    private function field(string $field): ?string {
        return $field==='' ? null : (Policy::FIELDS[$field] ?? $this->fields[$field] ?? null);
    }

    /** Same order as hybridRedact in dist/context.js: written-out emails, name cues, then the model. */
    private function names(string $text): string {
        $text=preg_replace_callback('/(?<![\w.+%-])[\w.%+-]{1,64}\s*\[at\]\s*[a-z0-9-]{1,63}(?:\s*\[dot\]\s*[a-z0-9-]{1,63}){1,5}(?![a-z0-9-])/i',
            fn($m)=>$this->token('EMAIL',$m[0]),$text);
        foreach(Policy::PEOPLE as $rule){
            if($text===null)break;
            $text=preg_replace_callback('~'.$rule.'~u',fn($m)=>$m[1].$this->token('NAMA',$m[2]),$text);
        }
        if($text===null)throw new \RuntimeException('regex');
        return People::replace($text,fn($type,$value)=>$this->token($type,$value));
    }
    public function restore(string $text): string { return strtr($text, $this->values); }
    public function counts(): array { return $this->counts; }

    /** Preserve object/list shape. Treat JSON numbers that look like identifiers as sensitive too. */
    private function walk($node, string $operation, int $depth = 0, string $field = '') {
        if ($depth > 64 || ++$this->nodes > 20000) throw new \RuntimeException('depth');
        if (is_string($node) && ($this->bytes += strlen($node)) > 1048576) throw new \RuntimeException('size');
        // A field the site owner marked is masked whole, whatever its shape: true/false, a list or an object.
        if ($operation === 'redact' && isset($this->fields[$field])) {
            if (is_bool($node)) return $this->token('KUSTOM', $node ? 'true' : 'false');
            if ((is_array($node) || $node instanceof \stdClass) && (array) $node !== []) {
                $json = json_encode($node, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
                if ($json === false) throw new \RuntimeException('unsupported');
                return $this->token('KUSTOM', $json);
            }
        }
        if (is_array($node) || $node instanceof \stdClass) {
            if (is_object($node)) $node = clone $node;
            foreach ($node as $k => $v) {
                if ($depth === 0 && preg_match('/^(?:api[_-]?key|authorization|x-api-key|access_token|secret|password)$/i', (string)$k)) continue;
                $next=$this->field($field)?$field:self::key((string)$k);
                $item = $this->walk($v, $operation, $depth + 1,$next);
                if (is_array($node)) $node[$k] = $item;
                else $node->{$k} = $item;
            }
            return $node;
        }
        if (is_string($node) || is_int($node) || (is_float($node)&&$this->field($field))) {
            $result = $operation==='redact'?$this->redact((string)$node,$field):$this->{$operation}((string)$node);
            if ($result !== null && $result !== (string)$node) return $result;
        } elseif (is_resource($node) || is_object($node)) {
            throw new \RuntimeException('unsupported');
        }
        return $node;
    }

    public function body($body, bool $restore = false) {
        $json = false;
        $input = $body;
        if (is_string($body) && strlen($body)>1048576) throw new \RuntimeException('size');
        if (is_string($body) && preg_match('/^\s*[\[{\"]/', $body)) {
            try {
                $input = json_decode($body, false, 64, JSON_THROW_ON_ERROR | JSON_BIGINT_AS_STRING);
                $json = true;
            } catch (\JsonException $e) {
                // A plain-text answer can start with a token. Never forward broken JSON as if it were checked.
                if (!$restore && !self::startsWithToken($body)) throw $e;
            }
        }
        $this->nodes = $this->bytes = 0;
        if (!$restore) $this->walk($input, 'reserve');
        $this->nodes = $this->bytes = 0;
        $out = $this->walk($input, $restore ? 'restore' : 'redact');
        if (!$json) return $out;
        if (!$restore && !$this->counts) return $body;
        return json_encode($out, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
    }
}
