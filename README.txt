DEDP SIP Builder – Schools Division of Aklan
Designed and developed by: Mr. Antoniño F. Tolentino, Head Teacher I, Camanci Sur Elementary School

WHAT IT IS
A web app that turns a school's SIP 2023–2028 (Word .docx or PDF) into the three DEDP-aligned files:
the Word SIP, the Excel SIP workbook and the SWOT Matrix. It runs entirely in the browser:
no server, no account, no AI credits. Files never leave the user's computer.

PUT IT ONLINE (GitHub Pages, same as the MOOE and PIRPA portals)
1. Create a new GitHub repository, e.g. "dedp-sip".
2. Upload everything in this folder (index.html, css/, js/, lib/) keeping the folders.
3. Settings → Pages → Source: "Deploy from a branch", branch main, folder / (root) → Save.
4. After a minute the app is at https://<your-username>.github.io/dedp-sip/ – shorten it with TinyURL.

USE IT OFFLINE
Unzip the folder and double-click index.html (Chrome or Edge). Everything works without internet.

GCASH BLOCK ON THE SUPPORT PAGE
Open js/app.js and fill APP.gcash at the top:
  const APP = { version: "1.0", gcash: { number: "09xx xxx xxxx", qr: "data:image/png;base64,..." } };
(qr can also be a file name such as "gcash-qr.png" placed beside index.html.)

UPDATING
Replace the changed files in the repository. Schools' drafts are kept in their own browsers and are not affected.
