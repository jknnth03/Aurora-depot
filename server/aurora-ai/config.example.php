<?php

// Copy to ~/aurora-ai-depot/config.php on the server and fill in the key
// there. Never commit the real config.php or put it inside public_html.
return [
    // Groq API key from console.groq.com > API Keys (starts with gsk_).
    'groq_api_key' => '',

    // Groq retires models often. If the AI stops working, check
    // console.groq.com/docs/models and change this.
    'model' => 'openai/gpt-oss-120b',

    // Depot API, used to check that the person asking is logged in.
    'api_base' => 'http://aurora-depot.rdfmis.com/backend/public',

    // Questions each login may ask, and all of Depot together per day.
    // Groq's own limits are shared by every app that uses the same account.
    'per_hour' => 10,
    'per_day' => 20,
    'app_per_day' => 40,
];
