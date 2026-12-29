<script setup>
import { withBase } from 'vitepress';

const jobs = [
  { title: 'Answer while you are away', text: 'Say why you are gone and when you are back. Greet new people and find out who they are.', link: '/features/away', more: 'Away messages' },
  { title: 'Reply to the same questions', text: 'Prices, address, bank details: write the answer once and let people fetch it.', link: '/features/keyword-replies', more: 'Keyword replies' },
  { title: 'Take orders and bookings', text: 'Forms, a small catalogue and free time slots, right inside the chat.', link: '/features/orders', more: 'Business tools' },
  { title: 'Never forget anyone', text: 'Urgent alerts, reminders for unanswered chats and a summary every evening.', link: '/features/reminders', more: 'Reminders' },
  { title: 'Do more in your own chats', text: 'Type a dot and a word to plan a message, delete one, convert money or check the weather.', link: '/features/commands', more: 'Commands' },
  { title: 'Let your own AI help', text: 'It suggests answers from the facts you give it. You decide what is sent. Off until you want it.', link: '/features/ai-replies', more: 'AI replies' },
];
</script>

<template>
  <div class="tm">
    <section class="hero">
      <div class="say">
        <h1>Someone is at the desk, even when you are not.</h1>
        <p>TeleMate is an open-source secretary for your own Telegram account. It answers your private chats, sorts out strangers, takes orders and reminds you who is waiting.</p>
        <p class="go">
          <a class="main" :href="withBase('/guide/install')">Install it</a>
          <a class="second" :href="withBase('/features/')">See every feature</a>
        </p>
      </div>
      <div class="chat" role="img" aria-label="An example chat. A visitor asks whether you are open and what a cake costs. TeleMate says when you are back and sends the price list.">
        <div class="them">Hi! Are you open today?</div>
        <div class="us">Hi Asha, Owner is away right now. Back around 18:00.</div>
        <div class="them">What is the price of a cake?</div>
        <div class="us">Hi Asha, cakes start at ₹500. Here is the full list:<span class="btn">Open the price list</span></div>
        <img class="face" :src="withBase('/logo.svg')" alt="" width="72" height="72" />
      </div>
    </section>

    <section>
      <h2>What do you need help with?</h2>
      <div class="jobs">
        <a v-for="job in jobs" :key="job.link" :href="withBase(job.link)">
          <h3>{{ job.title }}</h3>
          <p>{{ job.text }}</p>
          <span>{{ job.more }}</span>
        </a>
      </div>
    </section>

    <section class="split">
      <div>
        <h2>Change everything from Telegram</h2>
        <p>Use the buttons in the bot chat or open the Mini App. Pick a mode to start: Personal, Creator or Business. It fills in sensible values, and you can change each one, even for a single person.</p>
        <p><a :href="withBase('/guide/mini-app')">Look around the Mini App</a></p>
      </div>
      <img :src="withBase('/shots/app-home.png')" alt="The home page of the Mini App with your status, waiting chats and numbers" loading="lazy" />
    </section>

    <section class="own">
      <h2>Your bot, your data</h2>
      <p>Everyone runs their own copy with their own bot. There is no TeleMate server, no tracking and no account with us. It runs on Telegram's own serverless platform, so you don't rent a server either.</p>
      <p><a :href="withBase('/reference/privacy')">What is stored, and who receives what</a></p>
    </section>
  </div>
</template>

<style scoped>
.tm { max-width: 1152px; margin: 0 auto; padding: 0 24px 96px; }
section { margin-top: 96px; }
h2 { font-size: clamp(28px, 4vw, 40px); line-height: 1.15; font-weight: 700; max-width: 22ch; }
p { line-height: 1.6; }
.hero { margin-top: 56px; display: grid; grid-template-columns: 1.1fr 1fr; gap: 56px; align-items: center; }
h1 { font-size: clamp(40px, 6.2vw, 68px); line-height: 1.02; font-weight: 750; letter-spacing: -0.035em; text-wrap: balance; }
.say p { margin-top: 24px; font-size: 19px; color: var(--vp-c-text-2); max-width: 34em; }
.go { display: flex; flex-wrap: wrap; gap: 12px; }
.go a { padding: 12px 22px; border-radius: 999px; font-weight: 650; font-size: 17px; }
.main { border: 1.5px solid transparent; background: var(--coral); color: #2a1b3d; }
.main:hover { background: #ff8468; }
.second { border: 1.5px solid var(--vp-c-divider); color: var(--vp-c-text-1); }
.second:hover { border-color: var(--vp-c-text-2); }
.chat { position: relative; display: flex; flex-direction: column; gap: 12px; padding: 36px 28px 60px; border-radius: 32px; background: var(--coral); color: #2a1b3d; font-size: 17px; line-height: 1.4; }
.chat > div { max-width: 82%; padding: 12px 16px; border-radius: 20px; background: #fff; }
.chat .them { align-self: flex-end; border-bottom-right-radius: 5px; background: #2a1b3d; color: #fff; }
.chat .us { border-bottom-left-radius: 5px; }
.btn { display: block; margin-top: 10px; padding: 8px; border-radius: 10px; background: #ffe9e3; text-align: center; font-weight: 600; font-size: 15px; }
.face { position: absolute; left: 24px; bottom: -28px; border-radius: 22px; border: 5px solid var(--vp-c-bg); box-sizing: content-box; }
.jobs { margin-top: 32px; display: grid; grid-template-columns: repeat(3, 1fr); border-top: 1.5px solid var(--vp-c-text-1); }
.jobs a { padding: 26px 28px 30px 0; border-bottom: 1px solid var(--vp-c-divider); color: var(--vp-c-text-1); }
.jobs h3 { font-size: 21px; line-height: 1.25; font-weight: 650; }
.jobs p { margin-top: 8px; color: var(--vp-c-text-2); }
.jobs span { display: inline-block; margin-top: 14px; font-weight: 600; color: var(--vp-c-brand-1); }
.jobs a:hover span { text-decoration: underline; text-underline-offset: 4px; }
.split { display: grid; grid-template-columns: 1fr 380px; gap: 64px; align-items: center; }
.split img { border-radius: 24px; border: 1px solid var(--vp-c-divider); }
.split p, .own p { margin-top: 18px; font-size: 18px; color: var(--vp-c-text-2); max-width: 36em; }
.split a, .own a { color: var(--vp-c-brand-1); font-weight: 600; }
.own { padding: 48px; border-radius: 32px; background: var(--vp-c-bg-soft); }
a:focus-visible { outline: 3px solid var(--vp-c-brand-1); outline-offset: 3px; }
@media (max-width: 860px) {
  section { margin-top: 72px; }
  .hero, .split { grid-template-columns: 1fr; gap: 40px; }
  .jobs { grid-template-columns: 1fr 1fr; }
  .own { padding: 32px 24px; }
}
@media (max-width: 560px) {
  .jobs { grid-template-columns: 1fr; }
  .jobs a { padding-right: 0; }
}
</style>
