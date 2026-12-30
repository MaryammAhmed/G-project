# GAME DESIGN DOCUMENT (GDD)
# CyberGuard — Tactical Cybersecurity & AI Defense Training Platform

## 1. Executive Summary & Core Vision
CyberGuard is an immersive, gamified cybersecurity and AI-risk training platform designed for students, professionals, and digital citizens. Built on a cyberpunk hacktivist aesthetic, it combines rigorous industry-standard curricula (NIST, CISA, OWASP, MITRE ATT&CK) with real-time AI mentoring (Cipher) and interactive hands-on mission labs.

---

## 2. The Five Realms (Game Worlds & Curricula)
CyberGuard is structured into five distinct training realms, each tackling a critical threat domain:

1. **The Vault (Passwords & Authentication)**
   - **Core Topic:** NIST SP 800-63B-4 digital identity guidelines, passphrases vs. short complex passwords, password managers, and multi-factor authentication (2FA).
   - **Mechanics:** Crack Lab simulation demonstrating time-to-crack based on entropy; interactive password construction; 2FA practice verification desk.

2. **The Mirage (Phishing & Deception)**
   - **Core Topic:** CISA Secure Our World recognition, email headers, SPF/DKIM/DMARC protocols, and Phish Scale phishing severity ratings.
   - **Mechanics:** Email triage and header inspection; spotting urgency, domain spoofing, and malicious links.

3. **The Whisper (Social Engineering & Manipulation)**
   - **Core Topic:** Social engineering tactics, pretexting, baiting, quid pro quo, and MITRE ATT&CK reconnaissance frameworks.
   - **Mechanics:** Simulated DM chats and phone call triage; identifying psychological manipulation cues and defending personal information.

4. **The Oracle (Safe AI Use & Prompt Security)**
   - **Core Topic:** OWASP Top 10 for Large Language Models (LLM01 Prompt Injection, LLM02 Sensitive Information Disclosure), hallucination verification, and data minimization.
   - **Mechanics:** Prompt-injection lab (interacting with an AI bot to secure or exploit system prompts); fact-checking AI claims against verified sources.

5. **Breached (Attacks at Work)**
   - **Core Topic:** Invoice fraud (business email compromise), fake calls and voices, ransomware response, and data handling, from FBI IC3 and CISA guidance.
   - **Mechanics:** Five hands-on tasks: sort an inbox, check a changed bank account, survive a fake call, contain ransomware, and redact a document.

The sources for every realm are in `STANDARDS.md`.

---

## 3. Gameplay Mechanics & Progression
- **Open World:** Every realm and level is open from the start, so people and companies can train what they need first. (Version 1 locked them.)
- **Companies:** Managers share a join code, see completion by topic and department, and download a report. Finishing all 25 levels earns a certificate that can be checked online.
- **Scoring & XP:** Successful mission decisions award XP, track performance, and update user progress in PostgreSQL.
- **Interactive AI Mentor (Cipher):** An LLM-powered coach that provides dynamic guidance, answers module questions grounded in security standards, and gives context-aware feedback without lecturing.

---

## 4. Technical Architecture
- **Backend:** FastAPI (Python) with SQLAlchemy async, Alembic migrations, PostgreSQL (Neon), JWT authentication, and bcrypt password hashing.
- **Frontend:** Next.js 16 (React, TypeScript, Tailwind CSS) with a custom "Cyber-Goth / Hacktivist" design system.
- **AI Integration:** Groq API integration with strict prompt guardrails, fallback behavior, and stateless privacy preservation.
