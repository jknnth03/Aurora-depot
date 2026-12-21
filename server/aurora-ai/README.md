# Aurora Helper (AI): server setup

`public/ai-helper/ask.php` ships with every build and sends questions to Groq.
It needs this folder on the server at `~/aurora-ai-depot` (outside
`public_html`, so nothing here can be downloaded):

```
~/aurora-ai-depot/
  config.php      the Groq API key (copied from config.example.php)
  usage/          made by ask.php: question counts
```

This is separate from Aurora Feedmill's `~/aurora-ai`, which points to the
Feedmill API.

Setup, once: copy `config.example.php` to `~/aurora-ai-depot/config.php`, put
the key in it yourself (cPanel File Manager), and run
`chmod 600 ~/aurora-ai-depot/config.php`.

Until the key is there, the Ask AI tab says the AI helper isn't set up yet.
The Help tab and opening pages ("open Units") still work.

What is sent to Groq: the question, the last few chat messages, the help guide,
and how many of this month's weeks have each status. No names, answers or
photos.
