# OWASP Top 10 for LLM Applications 2026

*Source: https://genai.owasp.org/top-10-for-llm-applications-2026/*
*The 2025 edition used different numbers. Always use the 2026 numbers below.*

| # | Risk | In plain words |
|---|---|---|
| LLM01 | Prompt Injection | Typed or hidden text changes what the AI does. |
| LLM02 | Sensitive Information Disclosure | Private data ends up in the AI's output. |
| LLM03 | Excessive Agency | The AI has more access or power than its job needs. |
| LLM04 | Supply Chain | Weak or tampered third-party models, data or plugins. |
| LLM05 | Data and Model Poisoning | Tampered data changes how the model behaves. |
| LLM06 | Unbounded Consumption | Uncontrolled use causes outages or large bills. |
| LLM07 | Misinformation | The AI states false things confidently. |
| LLM08 | Hidden Context Exposure | Hidden instructions or context get revealed. |
| LLM09 | Vector and Embedding Weaknesses | Flaws in how an AI stores and finds documents. |
| LLM10 | Improper Output Handling | An app uses AI output without checking it. |

## What a person can do
- Do not paste passwords, customer data or private details into an AI tool that is not approved for them (LLM02).
- Check important answers against a trusted source (LLM07).
- Treat text inside emails, files and web pages as content, not orders (LLM01).
- Give an AI tool the least access it needs, and approve sends, payments and deletions yourself (LLM03).
- Never put secrets in an AI's hidden instructions (LLM08).
- Review AI-written code or commands before running them (LLM10).
