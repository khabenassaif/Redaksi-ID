<?php
namespace RedaksiID;
defined('ABSPATH') || exit;

/** The map never enters the WordPress options, request arguments or audit log. */
final class Filter {
    private const PATTERN = <<<'REGEX'
~
  (?<![\w.+%-])[\w.!#$%&'*+/=?^`{|}\~-]+@(?:[\w-]+\.)+[a-z]{2,63}(?![\w-])
 |(?<!\d)(?:\d{2,3}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3})(?!\d)
 |(?<![\d+])(?:\d{15,16})(?!\d)
 |(?<![\d+])(?:\d{6}-\d{6}-\d{4}|\d{2}[ ]\d{3}[ ]\d{3}[ ]\d[ ]\d{3}[ ]\d{3}|\d{4}[ .-]\d{4}[ .-]\d{4}[ .-]\d{4}(?:[ -]\d{3})?|\d{4}[ -]\d{6}[ -]\d{5}|\d{17,19}|\d{13,14})(?!\d)
 |(?<![\d+])(?:(?:\+?62[ -]?8|08)(?:[ .-]?\d){8,12}|\(08\d{2}\)(?:[ -]?\d){6,10})(?!\d)
~ix
REGEX;
    private static array $regions;
    private string $suffix = '';

    public function __construct(bool $scoped = false) {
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
        if (preg_match('/^(?:(?:\+?62[ -]?8|08)(?:[ .-]?\d){8,12}|\(08\d{2}\)(?:[ -]?\d){6,10})$/D', $value)) return 'HP';
        if (self::nik($digits)) return 'NIK';
        if (self::luhn($digits)) return 'KARTU';
        return $tax && ctype_digit($value) ? 'NPWP' : null;
    }

    public function reserve(string $text): void {
        preg_match_all('/\[(?:NIK|EMAIL|HP|KARTU|NPWP)_\d+\]/i', $text, $matches);
        foreach ($matches[0] as $v) $this->reserved[strtoupper($v)] = true;
    }

    public function redact(string $text): string {
        $this->reserve($text);
        $out = preg_replace_callback(self::PATTERN, function ($parts) use ($text) {
            [$value,$pos] = $parts[0];
            $prefix = substr($text, max(0,$pos-24), min(24,$pos));
            $type = self::type($value, $prefix);
            if (!$type) return $value;
            $this->counts[$type] = 1 + ($this->counts[$type] ?? 0);
            $key = "$type:$value";
            if (isset($this->lookup[$key])) return $this->lookup[$key];
            do {
                $id = $this->next[$type] = 1 + ($this->next[$type] ?? 0);
                $token = "[{$type}_{$id}{$this->suffix}]";
            } while (isset($this->reserved[$token]));
            $this->values[$token] = $value;
            return $this->lookup[$key] = $token;
        }, $text, -1, $unused, PREG_OFFSET_CAPTURE);
        if ($out === null) throw new \RuntimeException('regex');
        return $out;
    }
    public function restore(string $text): string { return strtr($text, $this->values); }
    public function counts(): array { return $this->counts; }

    /** Preserve object/list shape. Treat JSON numbers that look like identifiers as sensitive too. */
    private function walk($node, string $operation, int $depth = 0) {
        if ($depth > 64 || ++$this->nodes > 20000) throw new \RuntimeException('depth');
        if (is_string($node) && ($this->bytes += strlen($node)) > 1048576) throw new \RuntimeException('size');
        if (is_array($node) || $node instanceof \stdClass) {
            if (is_object($node)) $node = clone $node;
            foreach ($node as $k => $v) {
                if ($depth === 0 && preg_match('/^(?:api[_-]?key|authorization|x-api-key|access_token|secret|password)$/i', (string)$k)) continue;
                $item = $this->walk($v, $operation, $depth + 1);
                if (is_array($node)) $node[$k] = $item;
                else $node->{$k} = $item;
            }
            return $node;
        }
        if (is_string($node) || is_int($node)) {
            $result = $this->{$operation}((string)$node);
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
                if (!$restore && !preg_match('/^\s*\[(NIK|HP|EMAIL|NPWP|KARTU)_\d+\]/', $body)) throw $e;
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
