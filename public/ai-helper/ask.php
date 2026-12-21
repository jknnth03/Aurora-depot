<?php

/**
 * Aurora Helper: answers questions about Aurora Depot with an AI model hosted
 * by Groq.
 *
 * The browser never sees the API key. It lives outside public_html, in
 * ~/aurora-ai-depot (see server/aurora-ai/README.md):
 *   ~/aurora-ai-depot/config.php   returns ['groq_api_key' => ..., 'api_base' => ...]
 *   ~/aurora-ai-depot/usage/       question counts (rate limits)
 *
 * Only logged-in Depot users can ask: the login is checked against the Depot
 * API before anything is sent to Groq.
 */

declare(strict_types=1);

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-oss-120b';
const MAX_QUESTION = 500;
const MAX_HISTORY = 12;
const MAX_HISTORY_TEXT = 2000;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply(int $status, array $body): never
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    reply(405, ['error' => 'Use POST.']);
}

// ── Setup: the config lives outside public_html ──────────────────────
// From public_html/<site>/depot/ai-helper up to the home folder.
$aiHome = getenv('AURORA_AI_HOME') ?: dirname(__DIR__, 4) . '/aurora-ai-depot';
$configFile = $aiHome . '/config.php';

if (!is_file($configFile)) {
    reply(503, ['error' => 'The AI helper is not set up yet.']);
}

$config = require $configFile;
$apiKey = trim((string) ($config['groq_api_key'] ?? ''));
// Groq retires models often, so the model can be changed in the config.
$model = (string) ($config['model'] ?? DEFAULT_MODEL);
$groqUrl = (string) ($config['groq_url'] ?? GROQ_URL);
$apiBase = rtrim((string) ($config['api_base'] ?? ''), '/');
$perHour = (int) ($config['per_hour'] ?? 10);
$perDay = (int) ($config['per_day'] ?? 20);
$appPerDay = (int) ($config['app_per_day'] ?? 40);

if ($apiKey === '' || $apiBase === '') {
    reply(503, ['error' => 'The AI helper is not set up yet.']);
}

// ── Input ────────────────────────────────────────────────────────────
$input = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($input)) {
    reply(400, ['error' => 'Invalid request.']);
}

$question = trim((string) ($input['question'] ?? ''));
if ($question === '' || mb_strlen($question) > MAX_QUESTION) {
    reply(400, ['error' => 'Please type a question of up to ' . MAX_QUESTION . ' characters.']);
}

$history = [];
foreach (array_slice((array) ($input['history'] ?? []), -MAX_HISTORY) as $turn) {
    $role = $turn['role'] ?? '';
    $text = trim((string) ($turn['text'] ?? ''));
    if (!in_array($role, ['user', 'assistant'], true) || $text === '') {
        continue;
    }
    $history[] = ['role' => $role, 'content' => mb_substr($text, 0, MAX_HISTORY_TEXT)];
}
// The conversation has to start with the user.
while ($history && $history[0]['role'] !== 'user') {
    array_shift($history);
}

// ── Login check against the Depot API ─────────────────────────────
// Sent in a custom header: some Apache/PHP setups drop Authorization.
$auth = $_SERVER['HTTP_X_AURORA_TOKEN'] ?? '';
if (!preg_match('/^Bearer\s+(\S{10,500})$/', $auth, $m)) {
    reply(401, ['error' => 'Please log in again.']);
}
// The Depot API reads the login from its "sanctum" cookie first and the
// Bearer token second, so check them the same way.
$cookieToken = $_COOKIE['sanctum'] ?? '';
$logins = [$m[1]];
if (is_string($cookieToken) && preg_match('/^\S{10,500}$/', $cookieToken) && $cookieToken !== $m[1]) {
    array_unshift($logins, $cookieToken);
}

// Any route behind the login works; this one also gives this month's
// checklists, for questions such as "how many weeks are left?".
foreach ($logins as $token) {
    $ch = curl_init($apiBase . '/api/my-checklists?' . http_build_query(['month' => date('m'), 'year' => date('Y')]));
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => [
            'Authorization: Bearer ' . $token,
            'Cookie: sanctum=' . rawurlencode($token),
            'Accept: application/json',
        ],
    ]);
    $checklistsBody = curl_exec($ch);
    $authStatus = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    if ($authStatus === 200) {
        break;
    }
}

if ($authStatus === 401) {
    reply(401, ['error' => 'Please log in again.']);
}
// 403 is a valid login whose role has no access to the checklists.
if ($authStatus !== 200 && $authStatus !== 403) {
    reply(502, ['error' => 'Could not check your login. Please try again.']);
}

// ── Rate limits: per login, and for the whole app ────────────────────
$usageDir = $aiHome . '/usage';
if (!is_dir($usageDir)) {
    @mkdir($usageDir, 0700, true);
}

/** Counts one question in the file, unless a limit is already reached. */
function countQuestion(string $file, int $perHour, int $perDay): bool
{
    $fh = @fopen($file, 'c+');
    if ($fh === false) {
        reply(503, ['error' => 'The AI helper is not set up yet.']);
    }
    flock($fh, LOCK_EX);
    $now = time();
    $stamps = json_decode((string) stream_get_contents($fh), true) ?: [];
    $stamps = array_values(array_filter($stamps, fn ($t) => is_int($t) && $t > $now - 86400));
    $lastHour = count(array_filter($stamps, fn ($t) => $t > $now - 3600));
    $allowed = $lastHour < $perHour && count($stamps) < $perDay;
    if ($allowed) {
        $stamps[] = $now;
        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, json_encode($stamps));
    }
    flock($fh, LOCK_UN);
    fclose($fh);
    return $allowed;
}

if (
    !countQuestion($usageDir . '/' . hash('sha256', $token) . '.json', $perHour, $perDay)
    || !countQuestion($usageDir . '/app.json', $appPerDay, $appPerDay)
) {
    reply(429, ['error' => 'Question limit reached. Please try again later.']);
}

// ── Prompt ───────────────────────────────────────────────────────────
$guide = json_decode((string) @file_get_contents(__DIR__ . '/guide.json'), true) ?: [];
$guideText = ($guide['about'] ?? '') . "\n\n";
foreach ($guide['faqs'] ?? [] as $faq) {
    $guideText .= 'Q: ' . $faq['q'] . "\nA: " . $faq['a'] . "\n\n";
}

$system = <<<TXT
You are Aurora Helper, the help assistant inside Aurora Depot, a web system used by depot staff. You answer questions about how to use the system.

How to answer:
- Answer in the language the user writes in: English, Tagalog or Taglish.
- Keep answers short: a few sentences, or a short numbered list for steps.
- Write plain text only. No markdown, no headings, no bold, no tables.
- Base your answers on the guide below. When the guide doesn't cover a question, say you're not sure and suggest asking their system admin. Never invent pages, buttons or features.
- You can't see or change any data, and you can't do anything in the system for the user. You only explain. The one exception: this chat opens a page when the user types "open" and the page name, such as "open Units".
- Questions unrelated to Aurora Depot: say briefly that you can only help with Aurora Depot.

Guide to Aurora Depot:

{$guideText}
TXT;

// Only counts go to the AI: no names, answers or photos.
$checklists = is_string($checklistsBody) ? json_decode($checklistsBody, true)['data'] ?? null : null;
$live = '';
if ($authStatus === 200 && is_array($checklists)) {
    $weeks = [];
    foreach ($checklists as $item) {
        foreach ((array) ($item['current_month_weeks'] ?? []) as $week) {
            $weekStatus = (string) ($week['status'] ?? 'not_started');
            $weeks[$weekStatus] = ($weeks[$weekStatus] ?? 0) + 1;
        }
    }
    $live = 'This month, from the Depot API: ' . count($checklists)
        . ' area checklists; weeks by status: ' . json_encode((object) $weeks) . "\n\n";
}
$messages = [['role' => 'system', 'content' => $system], ...$history];
$messages[] = [
    'role' => 'user',
    'content' => "{$live}Question: {$question}",
];

// ── Ask Groq ─────────────────────────────────────────────────────────
$ch = curl_init($groqUrl);
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 60,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $apiKey, 'Content-Type: application/json'],
    CURLOPT_POSTFIELDS => json_encode([
        'model' => $model,
        'messages' => $messages,
        // Includes the model's reasoning, so leave room for the answer.
        'max_completion_tokens' => 1024,
        // Short help answers don't need deep reasoning.
        'reasoning_effort' => 'low',
    ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE),
]);
$body = curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
$curlError = curl_error($ch);

// Groq's limits are shared by the whole account, not per user.
if ($status === 429) {
    reply(502, ['error' => 'The AI helper is busy or has reached its limit for now. Please try again later.']);
}

$data = is_string($body) ? json_decode($body, true) : null;
$choice = $data['choices'][0] ?? [];
$answer = trim((string) ($choice['message']['content'] ?? ''));

if ($status !== 200 || $answer === '') {
    $reason = $curlError ?: ($data['error']['message'] ?? 'empty answer');
    error_log("Aurora Helper: Groq error {$status}: {$reason}");
    reply(502, ['error' => 'The AI helper had a problem. Please try again later.']);
}
if (($choice['finish_reason'] ?? '') === 'length') {
    $answer .= "\n\n(The answer was cut short. Please ask a more specific question.)";
}

reply(200, ['answer' => $answer]);
