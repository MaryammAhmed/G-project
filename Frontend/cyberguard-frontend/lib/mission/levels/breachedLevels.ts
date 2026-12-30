/*
  Module 6, "Breached": five workplace attacks at a small company, Harbor Foods.
  Arabic text: lib/mission/localization/breached.ts. Tasks: components/game/WKTasks.tsx (sources listed there).
*/

import { decide, finish, story, wk } from "../make";
import type { LevelSpec } from "../make";

const whyReport = "Tell the security team first, then delete it. They can warn everyone who got the same message.";
const whyPhone = "Check a changed bank account on a channel the sender does not control, such as a phone number you already had.";
const whyCallBack = "AI can copy a face and a voice. Hang up, look the number up yourself and call back.";
const whyIsolate = "Take the computer off the network first. That stops the attack from reaching other computers.";
const whyRedact = "Share the problem, not the person. Remove names, numbers and addresses, and use only tools your company allows.";

export const breachedLevels: LevelSpec[] = [
  {
    level: 1,
    title: "First Day, Full Inbox",
    badge: "First Reporter",
    icon: "📣",
    incident: "It is the player's first day at Harbor Foods. Several messages in the work inbox are attacks, some are normal, and some need a check.",
    beats: [
      story("m6-inbox-1", "Welcome to Harbor Foods. It's your first day in the office team, and your inbox is already full."),
      story("m6-inbox-2", "Your teammate Omar leans over: 'Somebody is sending fake emails to all of us this week. Careful.'", "alert"),
      decide("m6-inbox-3", "An email says your mailbox is full and wants you to sign in. The address looks wrong. What do you do?", "Think about your teammates too.", [
        { text: "Delete it and carry on. Problem solved.", fallback: "You are safe, but your teammates still have the same email. " + whyReport },
        { text: "Report it to the security team, then delete it.", correct: true, fallback: whyReport },
        { text: "Click unsubscribe so they stop writing.", fallback: "A link in a fake email is still a fake link, even the unsubscribe one. " + whyReport },
        { text: "Forward it to the whole team to warn them.", fallback: "Now everyone has the dangerous link twice. " + whyReport },
      ]),
      wk("m6-inbox-4", "Time to clear the inbox. Decide what to report, what to check and what is normal.", "inbox"),
      decide("m6-inbox-5", "Omar whispers: 'I clicked one of them an hour ago. I'm scared to tell anyone.' What do you say?", "What helps the company most right now?", [
        { text: "Keep quiet. Maybe nothing happened.", fallback: "Waiting gives the attacker more time. A fast, honest report limits the damage." },
        { text: "Just restart the computer. That clears it.", fallback: "A restart does not take back a stolen password. The security team needs to know." },
        { text: "Tell the security team now. I'll come with you.", correct: true, fallback: "A fast, honest report limits the damage. Reporting a mistake is the right thing to do." },
      ]),
      finish("m6-inbox-6", "Report it, then delete it. Never click anything inside, not even unsubscribe. If you already clicked, say so quickly."),
    ],
  },
  {
    level: 2,
    title: "The Invoice",
    badge: "Call-Back Pro",
    icon: "🧾",
    incident: "A regular supplier's invoice arrives with a new bank account. It is business email compromise: a criminal wants the payment sent to their own account.",
    beats: [
      story("m6-pay-1", "Week two. You now help with payments. Delta Paper, a supplier you pay every month, has sent an invoice."),
      story("m6-pay-2", "It looks perfect: same logo, same amount. Only the bank account is new, and they want the money today.", "alert"),
      wk("m6-pay-3", "Put last month's invoice next to this one. Find what changed, then check it safely.", "invoice"),
      decide("m6-pay-4", "Another email comes from the supplier's real address. It also asks for a new bank account. Is the real address enough?", "Could someone else be using a real mailbox?", [
        { text: "Yes. The address is real, so the request is real.", fallback: "A real mailbox can be hacked, so a real address is not proof. " + whyPhone },
        { text: "Yes, if the email has the company logo.", fallback: "Anyone can copy a logo. " + whyPhone },
        { text: "No. A mailbox can be hacked, so I still call the number we have.", correct: true, fallback: whyPhone },
      ]),
      decide("m6-pay-5", "Bad news: a colleague paid a fake invoice ten minutes ago. What comes first?", "Minutes matter here.", [
        { text: "Contact our bank now and ask it to recall the payment.", correct: true, fallback: "Contact the bank right away and ask for a recall. Then report it to your security team and the police or cybercrime unit." },
        { text: "Email the scammer and ask for the money back.", fallback: "They will not send it back, and you lose time. Contact the bank right away and ask for a recall." },
        { text: "Wait until the end of the month to see what happens.", fallback: "Every hour makes the money harder to recover. Contact the bank right away and ask for a recall." },
      ]),
      finish("m6-pay-6", "New bank details? Call the number you already have before you pay. If money has gone, contact the bank at once."),
    ],
  },
  {
    level: 3,
    title: "The Boss on Video",
    badge: "Deepfake Dodger",
    icon: "🎥",
    incident: "Someone uses an AI-made copy of the boss's face and voice in a video call to get a secret transfer.",
    beats: [
      story("m6-video-1", "It's late on Thursday. Almost everyone has gone home. A video call pops up: it's the boss."),
      story("m6-video-2", "Same face. Same voice. But the boss has never called you before, and they sound rushed.", "alert"),
      decide("m6-video-3", "Before you answer: what would prove it is really the boss?", "What can AI copy, and what can it not?", [
        { text: "Seeing their face move and talk.", fallback: "AI can copy a moving face. " + whyCallBack },
        { text: "Me calling them back on the number in our directory.", correct: true, fallback: whyCallBack },
        { text: "They know my name and my job.", fallback: "Your name and job are easy to find online. " + whyCallBack },
      ]),
      wk("m6-video-4", "Pick up the call. Stay polite, stay calm, and don't give in.", "call"),
      decide("m6-video-5", "Your team wants a simple plan for the next fake call. Which one works best?", "It has to work even when the copy is perfect.", [
        { text: "Agree on a secret word, and always call back before any payment.", correct: true, fallback: "A secret word and a call back both work even when the face and voice are perfect copies." },
        { text: "Only trust calls with good video quality.", fallback: "Good quality is not proof, and a real call can be blurry. " + whyCallBack },
        { text: "Ask the caller to send a photo of their ID.", fallback: "A photo of an ID can be faked too. " + whyCallBack },
      ]),
      finish("m6-video-6", "A face or a voice is not proof any more. Rushed and secret? Hang up, look the number up yourself, and call back."),
    ],
  },
  {
    level: 4,
    title: "Red Screen",
    badge: "Fire Door",
    icon: "🔌",
    incident: "Ransomware has locked the player's computer and is trying to spread across the office network.",
    beats: [
      story("m6-lock-1", "Monday, 9:02. You open a file and your screen turns red: 'YOUR FILES ARE LOCKED. PAY IN 24 HOURS.'", "breach"),
      story("m6-lock-2", "This is ransomware: a program that locks your files and asks for money. Right now it is looking for more computers.", "alert"),
      wk("m6-lock-3", "Quick! Choose the first four steps, in the right order, before it reaches the whole office.", "redgate"),
      decide("m6-lock-4", "The security team says the backups are safe. Why did they survive?", "Where should a backup live?", [
        { text: "They were in another folder on the same computer.", fallback: "Ransomware locks every folder it can reach. A copy must be kept offline, away from the network." },
        { text: "They had a long file name the attack could not read.", fallback: "File names do not stop ransomware. A copy must be kept offline, away from the network." },
        { text: "They were kept offline, away from the network.", correct: true, fallback: "Ransomware can only lock what it can reach. Offline backups are out of reach." },
      ]),
      decide("m6-lock-5", "A colleague's screen turns red too. They reach for the office chat to tell everyone. What do you say?", "Who might be reading that chat?", [
        { text: "Good idea. Chat is the fastest way.", fallback: "Attackers may be reading the chat, and that computer is still connected. " + whyIsolate },
        { text: "Disconnect the computer, then use the phone.", correct: true, fallback: whyIsolate + " Then phone: attackers may be reading email and chat." },
        { text: "Turn the screen off and wait for it to stop.", fallback: "Turning the screen off does not stop the attack. " + whyIsolate },
      ]),
      finish("m6-lock-6", "Disconnect, phone the security team, tell them everything, and wait. Backups must stay offline."),
    ],
  },
  {
    level: 5,
    title: "Data Out the Door",
    badge: "Data Guardian",
    icon: "🗂️",
    incident: "The player wants to use an AI tool to answer a customer, but the draft message contains the customer's personal data.",
    beats: [
      story("m6-data-1", "Friday. A customer is upset about a broken blender and wants a kind reply. An AI tool could help you write it fast."),
      story("m6-data-2", "You paste the whole customer file into the box. Your finger is over the Send button.", "alert"),
      decide("m6-data-3", "Before anything else: which AI tool should you use for work?", "Who decides where customer data may go?", [
        { text: "Any free one, as long as it is popular.", fallback: "Popular does not mean approved. Your company must know where its customers' data goes. " + whyRedact },
        { text: "One my company has approved for work.", correct: true, fallback: whyRedact },
        { text: "My personal account, so the company is not involved.", fallback: "Then customer data sits in a private account the company cannot protect. " + whyRedact },
      ]),
      wk("m6-data-4", "Now clean the message. Black out what points to the customer and keep what the AI needs.", "redact"),
      decide("m6-data-5", "One hour later you see it: you emailed the customer list to the wrong address. What now?", "Who can still help if they know early?", [
        { text: "Tell my manager and the security team right away.", correct: true, fallback: "Early news gives them time to limit the damage and to tell the people affected if they need to." },
        { text: "Email the stranger asking them to delete it, and tell nobody.", fallback: "You cannot check that they deleted it. Your company must know, so tell your manager and the security team right away." },
        { text: "Delete the email from my sent folder.", fallback: "That only deletes your copy. Tell your manager and the security team right away." },
      ]),
      finish("m6-data-6", "Give the AI the problem, not the person. Use approved tools, and speak up fast if data goes to the wrong place."),
    ],
  },
];
