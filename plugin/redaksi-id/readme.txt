=== Redaksi-ID ===
Tags: privacy, redaction, indonesia, ai, personal data
Requires at least: 6.8
Tested up to: 7.2
Requires PHP: 8.0
Stable tag: 0.7.2
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Masks Indonesian personal data in AI plugin requests sent through the WordPress HTTP API, before the request leaves your site.

== Description ==

Redaksi-ID sits between your AI plugin and the AI provider. It replaces personal data in outgoing requests with tokens such as [NIK_1] or [HP_1], so the provider never receives the original values.

It recognizes Indonesian identity numbers (NIK, with region code and birth date checks), Indonesian mobile numbers, email addresses, tax numbers (NPWP) and card numbers (Luhn check). Since 0.3.0 it also recognizes bank accounts, street addresses and names written without a label. Redaksi-ID does not provide a chatbot, sends no analytics and calls no AI service of its own.

The built-in hosts are api.openai.com, api.anthropic.com and generativelanguage.googleapis.com. Matching uses the full host name. You can add other hosts in the settings. One mode applies to all of them.

* Redaction replaces data with tokens and keeps tokens in replies by default. It is the default after installing and after updating from an older version. If a check fails, the request is not sent.
* Monitor is a diagnostic mode without instruction and reply checks. The original data is still sent, even if the filter fails. After updating from an older version, choose and save it again in the settings to use it.

Both modes require HTTPS with WordPress's default certificate verification for registered hosts. Outgoing cookies are removed and redirects are disabled. Use the provider's final API URL. Test custom services that need cookies, private certificates or redirects on a staging site before updating.

Redaction stops a request when the format is not supported, a string is larger than 1 MiB, the structure is too deep or the filter fails. Monitor forwards the original body when the filter fails and the connection meets the transport policy. Use fictional data when testing.

= 19 types of data =

Besides five basic patterns, Redaction masks 14 types of data when they follow a recognized label or field name. Separate entries with a semicolon or a new line.

* Identity: family card (KK), passport, driving licence (SIM), vehicle plate, name, date of birth and address.
* Education: national student number (NISN) and university student number (NIM).
* Finance: bank account and virtual account (VA) numbers.
* Health: BPJS/JKN/KIS numbers, medical record numbers and diagnosis or medical history.

Fictional Indonesian message before filtering:

`Nama pasien: Sari Contoh; No. RM: 00-01-02; Diagnosis: Kondisi fiktif X`

After filtering, with contact recovery off:

`Nama pasien: [NAMA_1]; No. RM: [RM_1]; Diagnosis: [DIAGNOSIS_1]`

= Data without a label =

Since 0.3.0, some data is recognized from the surrounding words, without a label such as "Alamat:".

* Bank accounts after a bank name, for example BCA 1234567890 or Mandiri 123-00-1234567-8. Thousand-grouped amounts such as 10.000.000 are not treated as accounts.
* Street addresses with a number marker, for example Jl. Merdeka No. 10 RT 02/RW 05, Perum Griya Asri Blok C2 or Jalan Raya Bogor KM 25.5. Everyday phrases such as "jalan kaki" (walking) are not masked.
* Names after a form of address (Bapak, Ibu, Pak, Bu, Sdr., Mbak, Mas, Kak, Dr., Yth.), after "a.n." or "atas nama", after a self-introduction such as "saya bernama", after relatives such as "teman saya", after "untuk", "buat" or "milik", right before a phone number, email or student ID, and under a closing line such as "Hormat saya". Titles and places such as Presiden, Menteri or Ibu Kota are not treated as names.
* Other names are scored by the same context model as the Ruang tulis web demo. The model was trained on synthetic sentences and can be wrong.
* Vehicle plates after a word such as mobil, motor, truk or bus, for example Mobil Avanza putih B 1234 XYZ. Without a label such as "Nopol:" or "Plat nomor:", only a known region code with four digits and a letter series counts, so models such as Motor CB 150 R are not masked and shorter plates can be missed.
* Labelled NIK/KTP and phone numbers are recognized even with untidy spaces or hyphens, as are +62 (812) and (+62) 812 formats.

Name detection is on by default and can be turned off in Settings > Redaksi-ID. Turn it off if visitors often ask about public figures, because their names can be masked too. Name detection applies to outgoing messages only. Replies are filtered with the basic patterns, without name detection.

Fictional Indonesian message before filtering:

`Saya Budi Santoso, tinggal di Jl. Merdeka No. 10. Transfer ke BCA 1234567890 a.n. Budi Santoso.`

After filtering:

`Saya [NAMA_1], tinggal di [ALAMAT_1]. Transfer ke BCA [REKENING_1] a.n. [NAMA_1].`

Checks also cover known JSON fields such as nama_pasien, fullName, no_rekening and medicalRecordNumber. Values in known sensitive fields can be masked completely without format validation. Text values for a diagnosis, name or address can include other words up to the next separator. Free text and photos of documents are not recognized in general.

Redaction holds a message or reply when it detects an OTP, PIN, CVV/CVC, password, API key or session token, including some labelled credential formats and JSON fields. Do not put secrets in messages. Service credentials in headers or excluded authentication fields remain the AI plugin's responsibility. Monitor forwards the original data.

= Conversation protection =

When a request is held, the visitor receives a message that matches the reason, for example a request to remove an OTP, or to contact the site owner when the chatbot still uses streaming. The message never contains the detected value. When requests were refused because of streaming or function calls in the last 24 hours, or when an AI-looking request went to an unregistered host, the settings page shows a warning and its menu item shows a count. While AI Engine still streams, the settings page says so before a visitor runs into it, and a button there turns streaming off in AI Engine's settings.

Redaction refuses a number of risky instruction patterns, input that appears to contain secrets, streaming requests and recognized tool declarations. Replies are checked to mask personal data in recognized text fields and to hold function calls or certain active content. Original data is not put back into answers automatically. Unexpected input and model output can still get through. Limit what your AI plugin is allowed to do and do not give secrets to the model.

The optional recovery setting is limited to one email address or mobile number from the last visitor message. The whole final answer must be exactly the contact token created for that request, and the restored value must itself be a valid email address or Indonesian mobile number. It supports specific final formats of Chat Completions, Messages and Gemini. Earlier messages, metadata, links and function instructions are never restored. Recovery does not verify who the visitor is. Leave it off for public chatbots.

= Self-test =

Settings > Redaksi-ID > Try a message shows what a visitor writes on one side and what the AI service would receive on the other. Paste a fictional message and Redaksi-ID shows whether it would be held (for example because of an OTP). A held message shows only the reason, because nothing of it would be sent. Otherwise you see what Redaction would mask and the type and count of each item. The check runs on your own site and is never sent to an AI service or written to the log. Use it with fictional data to see the coverage and the limits before you rely on it.

= Live preview for visitors =

Optional and off by default. When it is on and the plugin is in Redaction mode, visitors see a short note under the chat field while they type: how many personal data items were found and how the message looks with them masked. The note says plainly that the preview cannot confirm how that chat sends the message, because the browser cannot see which AI service the chat uses or the current mode. It works with the chat fields of AI Engine, and with any field that has the `data-redaksi-preview` attribute. You can also enter your own CSS selector.

The preview runs only in the visitor's browser. It never changes the field and sends nothing; the server still masks the real request. It is not loaded in Monitor mode, because that mode forwards the original data.

= Custom rules =

Add data that only your site uses, such as a member number. Open "Data only your site uses" in the settings. Each line there is a label: the value after "label:" is replaced with a [KUSTOM_n] token. Each line in JSON field names, under Advanced, is a field: the whole value of that field is masked, including true/false values, lists and objects. A label value is masked whole up to the next semicolon or line break, at any length, even if part of it was already recognized as other data. Labels are matched literally, not as patterns. Lines that do not fit are discarded when you save, and the page says how many. A label has 2 to 40 letters, digits, spaces, dots, slashes, underscores or hyphens and starts with a letter or digit. A JSON field name has 2 to 40 ASCII letters (a to z) or digits once spaces, dots, underscores and hyphens are removed. Request controls such as stream, model or messages cannot be custom fields. A built-in field name such as nama can be added too; its whole value is then masked whatever its shape. Up to 20 of each are kept, and changes are recorded in the log. A rule change is saved together with its log row in one database transaction; if either fails, nothing changes and the page says so. Changing custom rules therefore needs InnoDB tables (the WordPress default); on other storage engines the page refuses the change and explains why, and other settings still save. A settings form opened before someone else saved is refused, so it cannot undo their rules, and two saves never run at the same time. A form from an older version keeps the stored rules.

= For developers =

Other plugins can mask text with the same rules before they send it anywhere:

`$result = redaksi_id_redact( $text );`

The result has `text` (masked text, or `null` if the message would be held), `counts` (items per type) and `held` (the reason, or an empty string). Pass `array( 'names' => false )` to skip name detection. The filter `apply_filters( 'redaksi_id_redact', $text )` returns only the masked text, or an empty string when the message would be held.

The REST route `POST /wp-json/redaksi-id/v1/redact` with a `text` field returns the same result. It requires the `edit_posts` capability by default; change it with the `redaksi_id_rest_capability` filter. None of these write a log row.

== Installation ==

1. Upload redaksi-id.zip in Plugins > Add New > Upload Plugin, then install and activate it on a single site.
2. Open Settings > Redaksi-ID. Personal data is hidden from the start; the page lists the steps that are left.
3. Turn off streaming: with AI Engine, use the button on that page. In other chatbot plugins, turn off streaming and external functions in their own settings.
4. Send a test message with fictional data in your chatbot, for example HP: 0812-3456-7890. The last step is ticked once the number has been hidden. If it stays open, that chatbot may not be protected. Test each chatbot if you have more than one.
5. Optional: under Other settings, open "Notice near your chatbot", adjust the text and place the [redaksi_id_notice] shortcode near your AI form.

== Frequently Asked Questions ==

= Does Redaksi-ID send data anywhere? =

No. It does not contact any external service. It only changes requests that your AI plugin already sends through the WordPress HTTP API to a registered host.

= Which AI plugins does it work with? =

Plugins that send requests with the WordPress HTTP API (wp_remote_post and related functions), such as AI Engine with streaming turned off. Plugins that call cURL, an SDK or the browser directly are not covered.

AI Puffer chatbots are not protected. In a local test with AI Puffer 2.5.39, the chatbot opened its own cURL connection, so the message reached the provider unchanged and Redaksi-ID did not see it. The settings page warns when AI Puffer is active.

= Is the admin screen available in Indonesian? =

Yes. An Indonesian translation is included and is used on the settings page when your own language is Bahasa Indonesia (Users > Profile). Messages for visitors follow the site language.

== External services ==

Redaksi-ID does not connect to any external service by itself. The AI plugin you already use decides which provider receives the filtered requests. If that provider is OpenAI, Anthropic or Google, see their privacy policies: OpenAI (https://openai.com/policies/privacy-policy/), Anthropic (https://www.anthropic.com/legal/privacy) and Google (https://policies.google.com/privacy).

== Privacy ==

The log in the redaksi_id_log table (with your WordPress table prefix) stores the UTC time, host name, mode, event type and counts per data type. It never stores messages, full URLs, IP addresses, keys or token maps. The token map exists only in PHP memory while a request is processed. Since 0.3.0 the log also stores the refusal reason as a fixed word (stream, tools, secret, policy, active, format, size or error), never message content.

Log rows older than 90 days are deleted automatically every day through WP-Cron. Developers can change the retention period with the redaksi_id_log_days filter. When an AI-looking request goes to an unregistered host, the plugin stores only the host name and time (at most 10 hosts) so that the site owner can add it. Settings are kept until the plugin is deleted through WordPress. Deactivating the plugin stops the automatic cleanup but keeps the data. Also check the logging done by your AI plugin and your hosting provider.

Data other than the detected values is still forwarded by your AI plugin. The site owner decides which services are used.

== Limitations ==

Protection applies to text values in request bodies, mainly chat JSON, plain text and WordPress arrays. It does not cover headers, URLs, credential fields, JSON key names, files, encoded or compressed data, direct cURL requests, SDKs that bypass WordPress, or JavaScript in the browser. Recovery needs an intact token, a non-streaming response and a blocking request.

A 15- or 16-digit number without separators can be treated as an NPWP when no other pattern matches. On the other hand, 16 digits after an NIK or KTP label are always masked as an NIK, even when the region code or date is not valid. This is deliberately stricter because the label shows what the writer meant.

Names in the middle of a sentence without any of the cues above, uncommon names after "dari" or "dengan", addresses without a number marker, and accounts without a bank name or label can be missed. Accounts written before the bank name, for example 1234567890 (BCA), are not recognized yet. Name detection can mask public figures, brands or places written like personal names. Pattern-based redaction can miss data or mask other numbers. It is not a guarantee of legal compliance.

On MyISAM tables, custom rules cannot be changed, and other settings are saved as a single write. MyISAM has no row locks, so there the one-save-at-a-time lock relies on its 30-second expiry; a save that stalls for longer than that can be overtaken by a newer one.

== Development ==

Source code, tests and build scripts: https://github.com/khabenassaif/Redaksi-ID

Policy.php is generated from build_policy.py in that repository, which also builds the matching JavaScript rules for the web demo. The name model weights come from research/train_names.cjs. Run `python3 package.py` to rebuild the plugin, `npm run test:php` for the PHP tests and `npm test` for the JavaScript tests.

== Credits ==

District codes are derived from cahyadsn/wilayah (MIT licence). See wilayah-LICENSE.txt.

== Upgrade Notice ==

= 0.7.2 =
A labelled address or name no longer hides the rest of the message, so a question after an address still reaches the AI. Your settings stay as they are.

= 0.7.1 =
Recognizes names in more everyday sentences, such as "Saya Budi Santoso" and "surat izin untuk Siti Rahma". Your settings stay as they are.

= 0.7.0 =
A simpler settings page with a setup checklist, and a clearer note for visitors. If you use an AI Puffer chatbot: it is not protected, see the changelog. Detection, stored settings and the API do not change.

= 0.6.0 =
Masks Indonesian vehicle plates as [PLAT_1], with a label or after a vehicle word. No settings change.

= 0.5.0 =
Adds an optional live preview for visitors, custom labels and JSON fields, and a PHP function, filter and REST route for other plugins.

= 0.4.0 =
Requires WordPress 6.8 or later. The admin screen is now in English with an Indonesian translation included. Adds a self-test box on the settings page that shows whether a message would be held and, if not, what it would mask, with no request and no log row.

= 0.3.0 =
Adds detection of unlabelled accounts, addresses and names, refusal reasons, warnings for unregistered AI hosts and 90-day log retention.

== Changelog ==

= 0.7.2 =
* A labelled name, address or diagnosis now ends at the end of its sentence or at the next label. "Alamat: Jl. Melati 5, Kota Bandung. Berapa ongkirnya?" keeps the question, and "Nama: Budi Santoso, HP 0812-3456-7890" hides the name and the number separately.
* More name labels, such as "Nama anak:" and "Nama pemesan:".
* The next person in a list is hidden too, as in "Rani Biru dan Tono Hartono". About a quarter of place and organization names in that position are hidden as well.
* A name after a relation and a comma is recognized: "adik saya, Putri Ayu".
* Stored settings and the API do not change.

= 0.7.1 =
Recognizes names in more everyday sentences. Stored settings and the API do not change.

= 0.7.0 =
* Settings page: opens with the steps that are left and ticks them by itself, then shows only the protection status ("on" only after personal data has been hidden in a message) and what was hidden in the last 30 days. Everything else is folded. Works on phones.
* One main switch that saves at once replaces the choice between Redaction and Monitor. Switching off and on again keeps the other settings.
* AI Engine starts with streaming on, and every message is refused until it is off. The page now says so from the start, with a button that turns it off.
* Correction: AI Puffer chatbots were listed as supported but are not protected, because they send messages without going through WordPress. The settings page now warns about this, and the visitor note no longer appears in them.
* Requests without a body, such as fetching the list of models, are no longer logged as checked messages.
* Recent activity replaces the data flow log table: each row says in plain words what was hidden or why a message was held. The stored data is the same.
* Visitor note: shorter, with the replaced parts marked, and it follows light and dark chats.
* An empty notice goes back to the standard text instead of showing an error page. The plugin list has a Settings link.

= 0.6.0 =
* Vehicle plates become [PLAT_n] tokens: after a label (plat nomor, nopol, nomor polisi, TNKB, license plate), and after a vehicle word. Works in requests, replies, the self-test, the live preview and the API. In the JSON body of a request or reply, fields such as nomor_polisi or licensePlate are masked too; JSON pasted as plain text is only checked as text.

= 0.5.0 =
* Live preview for visitors (off by default): a note under the chat field shows which personal data was found while they type. Runs in the browser only, only in Redaction mode, and does not claim to confirm how the chat sends the message.
* Custom rules: your own labels and JSON field names become [KUSTOM_n] tokens, whole values of any length or shape. Literal matching, up to 20 each, changes logged.
* Settings: one save at a time, a stale form is refused, a failed save (settings, rule copy or audit row) is rolled back and reported instead of "Settings saved", discarded rule lines are counted, and a form without the rule fields keeps the stored rules.
* `redaksi_id_redact()`, the `redaksi_id_redact` filter and the `redaksi-id/v1/redact` REST route let other plugins mask text. They fail closed when a message would be held.

= 0.4.0 =
* Self-test box in Settings > Redaksi-ID: paste a fictional message to see whether it would be held and, if not, what Redaction would mask and the type and count of each item. Runs locally, sends nothing and writes no log row.
* Source strings are now in English, with an Indonesian translation included. Requires WordPress 6.8.

= 0.3.0 =
* Detects bank accounts after a bank name, numbered street addresses and names without a label. Name detection can be turned off and changes are logged.
* Records refusal reasons in the log and shows visitors a message that matches the reason.
* Warns about streaming, function calls and unregistered AI hosts on the settings page and with a count on its menu item.
* Deletes log rows after 90 days.
* Labelled NIK and phone numbers accept untidy spacing, and +62 (812) formats are recognized. 16 digits after an NIK or KTP label always become an NIK token.
* Contact recovery only restores values that are themselves a valid email address or mobile number.

= 0.2.0 =
* 13 more data types, secret detection in conversations, JSON field filtering and wider reply checks. Only contacts that meet the old policy can be restored, optionally.

= 0.1.2 =
* Instruction and reply protection, privacy by default without automatic recovery, and optional contact recovery with single-use tokens.

= 0.1.1 =
* Stronger transport checks, metadata log and JSON processing. More phone, NIK, NPWP and card formats. Test connection compatibility again before activating on a production site.

= 0.1.0 =
* Local filtering, Monitor and Redaction modes, data flow log, host settings and visitor notice.
