(function(){'use strict';
const box=document.createElement('section');box.className='notice';box.style.margin='20px 4.5% 0';box.setAttribute('aria-label','ระบบออนไลน์');
const title=document.createElement('strong');title.textContent='☁ ใช้งานบนคอมและมือถือด้วยสมุดออนไลน์';
const text=document.createElement('p');text.textContent='มีเซิร์ฟเวอร์และฐานข้อมูลส่วนตัวแล้ว เข้าสู่ระบบด้วยบัญชี ChatGPT เดียวกันเพื่อซิงก์คำศัพท์และความก้าวหน้า หน้าเดิมนี้ยังเก็บข้อมูลแยกในแต่ละเครื่อง';text.style.margin='8px 0 12px';
const link=document.createElement('a');link.href='https://chinese-words-from-you.nattasitrx.chatgpt.site/';link.className='button primary';link.textContent='เปิดสมุดออนไลน์';link.target='_blank';link.rel='noopener noreferrer';
box.append(title,text,link);document.querySelector('.topbar').after(box);
})();

