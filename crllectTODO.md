# todo for crllect

- [ ] Get styles and vars out of root html
  - maybe generate binary file and read from that, then do some cache trickery. Idk though
- [ ] move all afterburner and dxdelegate stuff under document.clear()
- [ ] Write tests for onboarding and animation regressions
- [ ] Directory page replace with newtab
- [ ] Everything in settings saves
- [ ] search engine save applying to new tab
- [ ] Instead of branding at top of every internal page, just logo + page
  - i.e. {LOGO} Settings
- [ ] fix search bar handling, it doesnt feel right. Have fun future me
- [ ] figure out if privacy and security stuff is feasible
- [ ] Bookmarks actually work (redirect function no-op or console log)
- [ ] Security button works, mock site settings page. Connect to privacy in security
- [ ] onboarding 4-7/8, scrollbar if too long, double top border. Fix that
- [ ] Extensions in onboarding should look more browserlike. Use arc onboarding as inspo
- [ ] remove github links
- [ ] about in settings having credits
- [ ] page zoom made work, idk how but ill figure it out (css scale property?)
- [ ] flush out night+ ui integ and profiles
- [ ] Class obfuscation
- [ ] font obfuscation
- [ ] branding svg obfuscation
- [ ] Make non compact vertical tabs minimized groups look nicer, maybe copy chevron and have it
      similar in placement to tab favicon?
- [ ] Make group and tab 3 dots same size
- [ ] Dragging to open and close bookmarks bar leaves the handle in the wrong place when openning,
      and deletes the handle when closing from the bottom. Thats stupid, make it not feel jank
      future me, thanks!
- [ ] Theres too much sub headings. Its annoying. There shouldnt be one under every h1 its abnoxious
- [ ] The wait that stops accidental drags is way too long and stops quick intentional drags. make
      it like 100 ms
- [ ] A lot of buttons redirect pane instead of making a new tab. Add a settings to dictate default
      behaviour, and make open in new tab default
- [ ] Figure out what the hell home button should do
  - Dashboard
  - Grid view of tabs/groups
  - Maybe multiple browser "desktops" that integrates users?
  - customizable grid? think twitch mod view
  - links
  - discord/dev updates
- [ ] Incognito button, makes a tab that is like a sub proxy, but it doesnt get as many perms, can
      easily be reset to make it behave like you've never visited the site, doesnt get added to
      history. Can maybe be its own fake desktop if I decide to do that for home button
- [ ] Tab cloaking
- [ ] have auth/login to night+ be under ddx://auth instead of a popup
- [ ] have default user say login and have pfp be a login icon
- [ ] startup-error styling sucks booty cheeks
- [ ] drag from bottom of screen to open dev tools like how dragging works for everything else
