| Setting | Starts as | You can set | Name in config.js |
|---|---|---|---|
| On or off | Off | On or off | `ai.enabled` |
| Hide under More features | Off | On or off | `ai.hidden` |
| Who gets it | Everyone | everyone, strangers only, people you know | `ai.audience` |
| Only people with these tags | None | Words, separated by commas | `ai.tags` |
| Active hours | Any time | Such as 09:00-18:00 | `ai.schedule` |
| Answers are | Suggested to you first | suggested to you first, automatic | `ai.replies` |
| AI service | Claude (Anthropic) | Claude (Anthropic), OpenAI-compatible | `ai.provider` |
| Address of the OpenAI-compatible service | Https://api.openai.com/v1 | Text | `ai.base_url` |
| Model | Not set | Text | `ai.model` |
| Tone | Not set | Text | `ai.tone` |
| Private instructions | Not set | Text | `ai.instructions` |
| Knowledge: facts it may use | Not set | Text | `ai.knowledge` |
| Messages it reads | 15 | 1 to 50 | `ai.context_messages` |
| Requests per day | 100 | 1 to 5000 | `ai.daily_limit` |
| Say that it is automatic | On | On or off | `ai.notice` |
| Text of that notice | Built-in text | Text | `ai.notice_text` |
| Sent when it has no answer | Built-in text | Text | `ai.fallback` |
