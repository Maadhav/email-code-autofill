// "Now" is 24 Dec 2026, 21:54 local time.
const T = new Date(2026, 11, 24, 21, 54, 30).getTime();
const at = (h, m, day = 24) => new Date(2026, 11, day, h, m, 0).getTime();
const when = (shown, tip = '') => EmailCodes.parseWhen(shown, tip, T);
check('12-hour clock', when('9:52 PM'), at(21, 52));
check('narrow space before PM', when('9:52\u202FPM'), at(21, 52));
check('24-hour clock', when('21:52'), at(21, 52));
check('midnight', when('12:05 AM'), at(0, 5));
check('late last night', when('11:58 PM'), at(23, 58, 23));
check('opened email', when('9:52 PM (2 minutes ago)', 'Dec 24, 2026, 9:52 PM'), at(21, 52));
check('older email uses the tooltip', when('Dec 20', 'Sun, Dec 20, 2026, 9:52 PM'), at(21, 52, 20));
check('older opened email', when('Dec 20, 2026, 9:52 PM (4 days ago)', 'Dec 20, 2026, 9:52 PM'), at(21, 52, 20));
check('unreadable date', when('24/12/2026', '24/12/2026, 21:52'), null);
