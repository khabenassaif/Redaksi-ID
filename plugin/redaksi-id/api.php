<?php
/**
 * Public PHP API for other plugins and themes.
 *
 *     $result = function_exists('redaksi_id_redact') ? redaksi_id_redact($text) : null;
 *     if ($result && $result['text'] !== null) { send($result['text']); }
 *
 * Or without a hard dependency (returns the text unchanged when Redaksi-ID is inactive):
 *
 *     $safe = apply_filters('redaksi_id_redact', $text);
 */
defined('ABSPATH') || exit;

if (!function_exists('redaksi_id_redact')) {
    /**
     * Mask personal data in a text with the site's Redaksi-ID rules. Nothing is sent or logged.
     *
     * @param string $text Text to check.
     * @param array  $args Optional. 'names' (bool) overrides the site's name detection setting.
     * @return array{text: ?string, counts: array<string,int>, held: string} 'text' is null when
     *               the text would be held (held is then a reason such as 'secret').
     */
    function redaksi_id_redact(string $text, array $args = []): array {
        return \RedaksiID\Plugin::api($text, $args);
    }
}
