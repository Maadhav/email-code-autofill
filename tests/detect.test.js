// Made-up emails only. Each case: [name, subject, body or preview, expected code or null]
const CODE_EMAILS = [
  ['Apple wording', 'Your Apple Account code is: 482913', '', '482913'],
  ['Microsoft wording', 'Microsoft account security code', 'Please use the following security code for the Microsoft account ma**l@x.example. Security code: 5512093 If you do not recognise the Microsoft account', '5512093'],
  ['short code', 'Your ride account', 'Your ride code is 4821. Never share this code.', '4821'],
  ['pairs of digits', 'Here is your code', 'Here’s the code you asked for: 48 29 13', '482913'],
  ['one digit per box, after', 'Sign in to Acme', 'Your code\n4\n8\n2\n9\n1\n3', '482913'],
  ['one digit per box, before', 'Your code', '4 8 2 9 1 3 is your sign-in code', '482913'],
  ['small letters', 'Log in', 'Your login code: a8f3k2', 'a8f3k2'],
  ['exchange login', 'Exchange login', 'Confirm Your Login 2026-12-24 21:54:03(UTC). Verification code: 482913. Your account 41234567 attempted login', '482913'],
  ['withdrawal', 'Withdrawal', 'Withdrawal verification code: 482913 Amount: 12000 USDT Address: TXk39ab8812 Order: 99120455', '482913'],
  ['plain subject', 'Your verification code is 482913', '', '482913'],
  ['code first', '739204 is your Acme verification code', 'This code expires in 10 minutes.', '739204'],
  ['Google style prefix', 'Google Verification Code', 'G-558201 is your Google verification code.', '558201'],
  ['two-letter prefix', 'FB-48291 is your confirmation code', '', '48291'],
  ['preview with lines joined', 'Sign in to Acme', 'Your verification code 104822 This code expires in 15 minutes. If you did not request this, ignore it.', '104822'],
  ['code after an instruction', 'Log in to Acme', 'Enter this code to sign in 660187 If you did not try to sign in, ignore this email.', '660187'],
  ['code on its own line', 'Confirm your sign-in', 'Use the verification code below. It expires in 10 minutes.\n\n593811\n\nThe Acme team', '593811'],
  ['split 3 and 3', 'Your login code', 'Your login code is 482 913. Do not share it.', '482913'],
  ['split with dash', 'Security code', 'Security code: 482-913', '482913'],
  ['eight digits split', 'One-time password', 'Your one-time password is 1029 3847', '10293847'],
  ['four digits', 'Your PIN', 'Your one-time PIN is 7318. It is valid for 5 minutes.', '7318'],
  ['letters and digits', 'GitHub-style device check', 'Verification code: 9F4K2Q', '9F4K2Q'],
  ['letters with dash', 'Slack-style confirmation code: XKT-9QF', 'Your confirmation code is below. Enter it to sign in.', 'XKT-9QF'],
  ['all letters with dash', 'Your sign-in code', 'Your sign-in code is QWX-RTP', 'QWX-RTP'],
  ['bank one-time password', 'OTP for your purchase', '482913 is your OTP for a purchase of AED 1,250.00 on card ending 4417 on 24/12/2026 at 21:54.', '482913'],
  ['next to an order number', 'Verify your order', 'Your verification code for order 5512345 is 482913.', '482913'],
  ['next to a phone number', 'Acme login code', 'Your login code is 220145. Questions? Call +973 0012 3456 or 800 12345.', '220145'],
  ['next to a date', 'Sign-in attempt on 24 December 2026', 'We noticed a sign-in on December 24, 2026 at 9:54 PM. Your security code is 830047.', '830047'],
  ['verify your account wording', 'Verify your email', 'Enter this code to verify your account 471902 Thanks, Acme', '471902'],
  ['use X to sign in', 'Acme', 'Use 318840 to sign in to your account. Never share this.', '318840'],
  ['looks like a year but is the code', 'Your verification code is 2026', '', '2026'],
  ['leading zeros', 'Your login code: 004210', '', '004210'],
  ['starred text', 'Login code', 'Your login code is *582014*', '582014'],
  ['Arabic digits and words', 'رمز التحقق', 'رمز التحقق الخاص بك هو ٤٨٢٩١٣', '482913'],
  ['invisible filler characters', 'Your code', 'Your sign-in code is\u00A0\u200B482913\u200C\u200C\u034F', '482913'],
  ['reset password', 'Reset your password', 'Use 770134 to reset your password. This code expires in 1440 minutes.', '770134'],
  ['booking site login', 'Your Bookings verification code', 'Your verification code is 615520. Manage your booking and check-in online.', '615520'],
  ['address in the footer', 'Your access code', 'Your access code is 905517. Acme Inc, 1455 Market Street, San Francisco, CA 94103', '905517'],
  ['building and road numbers in the footer', 'Login code 448120', 'Building 1459, Road 4626, Block 346, Springfield. CR No. 123456', '448120'],
];

const OTHER_EMAILS = [
  ['order confirmation', 'Order 482913 confirmed', 'Thanks for your order. Order number: 482913. Arriving 27 December 2026.'],
  ['order with hash', 'Your order #559201 has shipped', 'Track your parcel with tracking number 77120345.'],
  ['invoice', 'Invoice 202612 from Acme', 'Invoice no. 202612 for USD 4,500.00 is due on 31/12/2026.'],
  ['phone numbers', 'Please call me back', 'My number is +973 0033 4455, or call 0012 3456. Office: 415-555-0132.'],
  ['phone in a login alert', 'New sign-in to your account', 'If this was not you, call 00123456 or WhatsApp 00334455 at once.'],
  ['date only', 'New sign-in on 24 December 2026', 'We noticed a login at 21:54 on 2026-12-24 from Springfield.'],
  ['compact date', 'Login report 20261224', 'Login report for 20261224 is ready. Sign in to view it.'],
  ['discount code', 'Your code for 20% off', 'Use code SAVE2026 at checkout. Your code expires on 31 December.'],
  ['discount digits', 'Your exclusive code is here', 'Your code is 554433. Shop now for free shipping.'],
  ['promo code', 'A gift for you', 'Your promo code is 882211. Sign in to use it.'],
  ['flight booking', 'Your flight to Dubai', 'Confirmation code: K7PQ2M. Flight GF 504, 24 Dec 2026. Check-in opens 24 hours before.'],
  ['hotel booking', 'Reservation confirmed', 'Your confirmation code is 5567812. Check-in from 15:00.'],
  ['bank statement', 'Your December statement', 'Account ending 4417. Balance BHD 1,204.500. Reference 99120455. Never share your OTP.'],
  ['card payment', 'Payment received', 'Card **** 4417 was charged $1,250.00. Transaction ID 88120934.'],
  ['support ticket', 'Ticket 448120 updated', 'Please sign in to view case number 448120.'],
  ['password changed', 'Your password was changed', 'Your password was changed on Dec 24, 2026. If this was not you, reset it. Ref: 771203'],
  ['newsletter', '5000 developers write better code', 'Join 12000 readers. Learn to code in 2026. Offices at 1455 Market Street, CA 94103.'],
  ['calendar invite', 'Invitation: Weekly sync', 'Thursday 24 Dec 2026 14:00. Meeting ID: 845 1120 9934 Passcode is in the calendar.'],
  ['link only sign-in', 'Sign in to Acme', 'Click the link to log in: https://acme.example/login?code=482913&uid=771203'],
  ['IBAN', 'Bank details', 'Verify your details. IBAN BH67 BMAG 0000 1299 1234 56, SWIFT code BANKBHXX.'],
  ['statistics', 'Login activity', 'You had 48291 logins, 6200 users and 1500 items this week.'],
  ['postcode', 'Verify your address', 'Is this right? Flat 1204, Zip code 94103, Country code 973.'],
  ['two-factor turned on', 'Two-factor authentication is on', 'You will now need a code when you sign in. Turned on 24/12/2026 at 21:54.'],
  ['device ID in an alert', 'Security alert', 'A new device signed in. Device ID 88120934. Verify it was you. Reference code 7712033'],
  ['approve by matching', 'Approve sign-in request 88', 'Match number 88 to sign in. Request 5512093 from Springfield'],
  ['payslip', 'Payslip ready', 'Log in to view payslip 202612. Employee 10442.'],
  ['work ticket', 'AR-48213 updated', 'Please verify this ticket AR-48213 and sign in to comment. Sprint 20264'],
  ['build failed', 'PR review', 'Please verify your build. Commit 8842190 pushed, run 5581234 failed'],
  ['transfer', 'Transfer completed', 'Your transfer 7738201 of BHD 500 is complete. We will never ask for your one-time password.'],
  ['safety tips', 'OTP safety tips', 'Never share your OTP with anyone. Our helpline: 80001234'],
  ['identity check', 'KYC update', 'Verify your identity. Passport 7781234 expires 2027. Application 5561120'],
  ['video meeting', 'Meeting', 'Join Zoom Meeting ID: 845 1120 9934 Passcode: 482913'],
  ['ordinary words after code', 'Your access code changed', 'Your access code: please contact support about password changes'],
  ['empty', '', ''],
];

// The preview was cut before the code: say so instead of guessing.
const CUT_OFF = [
  ['cut preview', 'Your verification code', 'Hello, we received a request to sign in to your account. Please enter the following…'],
];

for (const [name, subject, body, want] of CODE_EMAILS) check(`finds: ${name}`, EmailCodes.findCode({ subject, body }).code, want);
for (const [name, subject, body] of OTHER_EMAILS) check(`ignores: ${name}`, EmailCodes.findCode({ subject, body }).code, null);
for (const [name, subject, body] of CUT_OFF) check(`flags: ${name}`, EmailCodes.findCode({ subject, body }), { code: null, likely: true });

const isMoney = (subject, body) => EmailCodes.findCode({ subject, body }).money;
check('money: withdrawal code', isMoney('Withdrawal request', 'Your verification code is 482913'), true);
check('money: card purchase code', isMoney('One-time password', '482913 is your OTP for a purchase of AED 1,250.00'), true);
check('money: sign-in code', isMoney('Sign in to Acme', 'Your verification code is 482913. It expires in 10 minutes.'), false);
check('money: sign-in code with a long footer', isMoney('Your login code', `Your login code is 482913. ${'If you did not ask for this, ignore this email. '.repeat(3)}Acme moves payments and transfers worldwide.`), false);
