// English question bank for the tutorial quizzes — the twin of quizzes-db.js.
// The keys are the Italian tutorial slugs on purpose: they come from the
// data-quiz-id attribute, which stays identical across both language trees so
// a quiz keeps working when a page is translated.
//
// HTML entities (&lt; &gt;) are mandatory in every string: raw < > would be
// parsed as real tags and break the quiz UI.

export const quizzesData = {
  "marketing-indie-dev": [
    {
      "q": "Three people say your idea is great. What is the most informative next step?",
      "options": [
        "Build every requested feature.",
        "Propose a test on a real task with a clear commitment.",
        "Treat paying demand as established."
      ],
      "correct": 1,
      "feedback": {
        "correct": "A concrete test distinguishes a positive reaction from actual commitment. Its result still needs context.",
        "wrong": "A concrete test distinguishes a positive reaction from actual commitment. Its result still needs context."
      }
    },
    {
      "q": "In an interview, you want to understand whether the problem exists. What do you ask first?",
      "options": [
        "How did you complete this task last time?",
        "Would you buy my app if it were cheap?",
        "Wouldn’t my solution be easier?"
      ],
      "correct": 0,
      "feedback": {
        "correct": "A recent incident reveals behavior and constraints without suggesting the answer.",
        "wrong": "A recent incident reveals behavior and constraints without suggesting the answer."
      }
    },
    {
      "q": "You have spoken to ten people. What can you conclude?",
      "options": [
        "The market is statistically validated.",
        "You should implement every request.",
        "You have material for recognizing patterns and designing the next test."
      ],
      "correct": 2,
      "feedback": {
        "correct": "Ten is a working goal rather than a universal threshold or a guarantee of a representative sample.",
        "wrong": "Ten is a working goal rather than a universal threshold or a guarantee of a representative sample."
      }
    },
    {
      "q": "Your landing offers a pilot still delivered partly by hand. How do you present it?",
      "options": [
        "Explain availability, scope, manual steps and terms.",
        "Describe it as fully automated.",
        "Hide the price until payment."
      ],
      "correct": 0,
      "feedback": {
        "correct": "People evaluating an offer need to know what they will actually receive and on which terms.",
        "wrong": "People evaluating an offer need to know what they will actually receive and on which terms."
      }
    },
    {
      "q": "A post attracts developers, but your product serves professional studios. What do you check?",
      "options": [
        "Only the number of likes.",
        "Whether visitors match the audience and take relevant actions.",
        "Whether other developers like the logo."
      ],
      "correct": 1,
      "feedback": {
        "correct": "Audience relevance and subsequent behavior help you assess the channel.",
        "wrong": "Audience relevance and subsequent behavior help you assess the channel."
      }
    },
    {
      "q": "From 200 visits in the same cohort you get 20 accounts and 2 customers. What is visit-to-customer conversion?",
      "options": [
        "10%.",
        "25%.",
        "1%."
      ],
      "correct": 2,
      "feedback": {
        "correct": "Two customers from 200 visits equal 1%. The 10% figure instead describes visit-to-account conversion.",
        "wrong": "Two customers from 200 visits equal 1%. The 10% figure instead describes visit-to-account conversion."
      }
    },
    {
      "q": "Twenty users register but never complete the useful task. What do you investigate first?",
      "options": [
        "The obstacle between signup and the first result.",
        "A new color palette for advertisements.",
        "How many posts to publish on five more channels."
      ],
      "correct": 0,
      "feedback": {
        "correct": "Registration is not activation. Watching first use helps identify where the path stops.",
        "wrong": "Registration is not activation. Watching first use helps identify where the path stops."
      }
    },
    {
      "q": "A cohort has not yet reached its second week. How do you record that window?",
      "options": [
        "As zero returning users.",
        "As not yet observable, avoiding comparisons with complete windows.",
        "As 100% retention."
      ],
      "correct": 1,
      "feedback": {
        "correct": "A period that has not elapsed is unavailable data, not zero or a forecast.",
        "wrong": "A period that has not elapsed is unavailable data, not zero or a forecast."
      }
    },
    {
      "q": "You get two purchases before a change and three after. Have you proved the change works?",
      "options": [
        "Yes, the increase proves the cause.",
        "Yes, any before-and-after comparison is an A/B test.",
        "No: small counts and possible context changes make the conclusion uncertain."
      ],
      "correct": 2,
      "feedback": {
        "correct": "The comparison can suggest a hypothesis. Without an appropriate design, it does not isolate the cause.",
        "wrong": "The comparison can suggest a hypothesis. Without an appropriate design, it does not isolate the cause."
      }
    },
    {
      "q": "A channel brings customers, but support and usage costs absorb revenue. What do you do before spending more?",
      "options": [
        "Check margins, retention and workload, then test a sustainable change.",
        "Increase the budget anyway to get more traffic.",
        "Treat founder time as free because you work alone."
      ],
      "correct": 0,
      "feedback": {
        "correct": "Growth needs to hold up in cost and required work. More revenue does not guarantee more margin.",
        "wrong": "Growth needs to hold up in cost and required work. More revenue does not guarantee more margin."
      }
    }
  ],
  "npm-vite-struttura-progetto": [
    {
      q: "What is NPM (Node Package Manager)?",
      options: [
        "A search engine for programmers.",
        "The default package manager for Node.js, used to install, share and manage a project's dependencies.",
        "A CSS framework, an alternative to Tailwind."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It works like an app store of libraries for JavaScript developers, letting you pull in external packages easily.",
        wrong: "No. It is the command-line tool for downloading, installing and updating packages and dependencies in your code."
      }
    },
    {
      q: "What is the 'package.json' file for in a project?",
      options: [
        "Holding the application's source code.",
        "Defining the project's metadata, its startup scripts and the list of required dependencies.",
        "Storing registered users' data."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It is the project's ID card. Without it, NPM doesn't know which dependencies to download or which scripts to run.",
        wrong: "No. It holds the configuration details, the required packages and the build/development commands (scripts)."
      }
    },
    {
      q: "What does running 'npm install' in a folder with a 'package.json' do?",
      options: [
        "Creates a backup of the local database.",
        "Downloads and installs every dependency listed in package.json into the node_modules folder.",
        "Starts the production server on AWS."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It reads the entries in package.json and downloads the actual package files the application needs to run.",
        wrong: "No. It downloads and organizes the code packages the project requires into the local install folder."
      }
    },
    {
      q: "What is the 'node_modules' folder?",
      options: [
        "The folder where optimized images for the site are saved.",
        "The directory where NPM physically installs all of the project's code packages and their sub-dependencies.",
        "The database holding the HTML files ready for publishing."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It is the folder holding all the JavaScript downloaded from the internet that your project's libraries need. It can get very large.",
        wrong: "No. It hosts the source code of every external package and module installed by NPM."
      }
    },
    {
      q: "Why should the 'node_modules' folder NEVER be pushed to Git/GitHub?",
      options: [
        "Because it contains secret files with payment details.",
        "Because it is enormous and can be regenerated at any moment by simply running 'npm install'.",
        "Because Git doesn't support files written in JavaScript."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Committing it slows Git down and clogs the repository. Anyone who downloads your project can recreate it by running `npm install` on their own machine.",
        wrong: "No. It is always excluded via `.gitignore` to avoid uploading gigabytes of dependencies that a single command can fetch again."
      }
    },
    {
      q: "What is the 'package-lock.json' file for?",
      options: [
        "Password-protecting access to package.json.",
        "Recording the exact versions of every installed dependency, so the project builds identically on every machine.",
        "Hiding vulnerable dependencies."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It locks the sub-dependencies down, so a developer who downloads the project months later gets the same versions and avoids crashes.",
        wrong: "No. It ensures the installed dependency tree stays identical for everyone on the team."
      }
    },
    {
      q: "What is Vite.js?",
      options: [
        "A lightweight relational SQL database.",
        "A modern, extremely fast build tool used for developing and compiling web applications.",
        "A free cloud hosting service."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Vite handles local development by serving files instantly, and compiles and minifies assets for production.",
        wrong: "No. It is the modern bundler and dev server that replaces older tools like Webpack."
      }
    },
    {
      q: "What is the difference between 'devDependencies' and 'dependencies' in package.json?",
      options: [
        "devDependencies are only needed during development and build (Vite, compilers); dependencies are also needed for the app to run online.",
        "dependencies holds CSS files, devDependencies holds JS files.",
        "There is no difference — the split is purely cosmetic."
      ],
      correct: 0,
      feedback: {
        correct: "Exactly! Tools like Vite, linters or test compilers serve the developer only and don't belong in the final production code.",
        wrong: "No. The former are developer utilities; the latter are packages the application genuinely needs at runtime."
      }
    },
    {
      q: "What does 'npm run dev' do in a Vite project?",
      options: [
        "Compiles the production bundle ready for hosting.",
        "Starts an ultra-fast local development server with Hot Module Replacement (instant refresh on save).",
        "Runs a security scan over the project's files."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It starts the local server so you can see your changes in the browser in real time as you write code.",
        wrong: "No. It starts the interactive local environment for fast development."
      }
    },
    {
      q: "What does the 'npm run build' command do?",
      options: [
        "Installs new extensions in VS Code.",
        "Compiles, optimizes, minifies and moves the source files into a distribution folder (usually 'dist/') ready for publishing.",
        "Initializes a new local Git repository."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It turns your raw source files into compressed, high-performance files ready to be published to your hosting server.",
        wrong: "No. It creates the final optimized version of the site's files (compilation/bundling) for production."
      }
    }
  ],

  "browser-devtools": [
    {
      q: "How do you open DevTools?",
      options: [
        "With F12, or right-click and Inspect.",
        "By installing a separate program.",
        "By restarting the browser."
      ],
      correct: 0,
      feedback: {
        correct: "They are already in your browser, ready to open.",
        wrong: "There is nothing to install: press F12, or right-click and Inspect."
      }
    },
    {
      q: "A button has the wrong colour. Which tab do you open?",
      options: [
        "Network",
        "Application",
        "Elements"
      ],
      correct: 2,
      feedback: {
        correct: "There you see which CSS rule decides the colour.",
        wrong: "Colours, spaces and sizes are checked in Elements, in the Styles box."
      }
    },
    {
      q: "You change a colour in Elements and then reload. What happens?",
      options: [
        "The change stays in your CSS file.",
        "The change disappears.",
        "Everyone can see the change."
      ],
      correct: 1,
      feedback: {
        correct: "It was only a trial. To keep it, copy it into your CSS file.",
        wrong: "DevTools do not touch your files: reloading puts everything back."
      }
    },
    {
      q: "In Styles a line is crossed out, with no yellow triangle. What does it mean?",
      options: [
        "Another rule won.",
        "The line is misspelt.",
        "The CSS file never arrived."
      ],
      correct: 0,
      feedback: {
        correct: "It is a rule that lost to another one.",
        wrong: "If it were misspelt you would see the triangle. Here another rule got the better of it."
      }
    },
    {
      q: "What do you find in the Console?",
      options: [
        "The sizes of the elements.",
        "The messages and errors from JavaScript.",
        "The pictures on the page."
      ],
      correct: 1,
      feedback: {
        correct: "You can also type a line of code there to try it.",
        wrong: "The Console shows what JavaScript says, errors included."
      }
    },
    {
      q: "A picture does not show and Network says 404. What do you check?",
      options: [
        "The speed of your connection.",
        "The file’s name and folder.",
        "The background colour."
      ],
      correct: 1,
      feedback: {
        correct: "404 means there is nothing at that address.",
        wrong: "The server answered but did not find the file: the name or the folder is usually wrong."
      }
    },
    {
      q: "Is the phone simulator enough to say “it works on mobile”?",
      options: [
        "Yes, it is identical to a phone.",
        "No, it shows sizes but you should also try a real phone.",
        "No, it is only for tablets."
      ],
      correct: 1,
      feedback: {
        correct: "It is great for sizes, but a finger and a real phone are another matter.",
        wrong: "The simulator helps a lot with sizes. Do the final test on a real phone."
      }
    },
    {
      q: "The site still remembers your old theme. Where do you look?",
      options: [
        "Application",
        "Lighthouse",
        "Sources"
      ],
      correct: 0,
      feedback: {
        correct: "There you can see, and delete, what the site has saved.",
        wrong: "Data saved in the browser lives in Application."
      }
    },
    {
      q: "What is a breakpoint for?",
      options: [
        "To split the layout into columns.",
        "To block adverts.",
        "To stop JavaScript on a line and look at the values."
      ],
      correct: 2,
      feedback: {
        correct: "It is the pause button for code.",
        wrong: "It pauses JavaScript at an exact spot, so you can see what each variable holds."
      }
    },
    {
      q: "What does Lighthouse give you?",
      options: [
        "A report card with marks and advice.",
        "A copy of the site.",
        "A list of visitors."
      ],
      correct: 0,
      feedback: {
        correct: "Speed, accessibility, best practices and SEO, with advice on improving.",
        wrong: "Lighthouse examines the page and gives it marks, with advice on how to improve it."
      }
    }
  ],
  "css-fondamentali": [
    {
      "q": "In <code>p { color: blue; }</code>, which part is the selector?",
      "options": [
        "<code>color</code>",
        "<code>p</code>",
        "<code>blue</code>"
      ],
      "correct": 1,
      "feedback": {
        "correct": "<code>p</code> selects paragraphs. <code>color</code> is the property; <code>blue</code> is its value.",
        "wrong": "<code>p</code> selects paragraphs. <code>color</code> is the property; <code>blue</code> is its value."
      }
    },
    {
      "q": "Paragraph B is inside a section, which is inside .group. Which selector reaches B?",
      "options": [
        "<code>.group &gt; p</code>",
        "<code>.group p</code>",
        "<code>p.group</code>"
      ],
      "correct": 1,
      "feedback": {
        "correct": "A space reaches descendants at any depth. > requires a direct child; p.group requires the group class on the paragraph.",
        "wrong": "A space reaches descendants at any depth. > requires a direct child; p.group requires the group class on the paragraph."
      }
    },
    {
      "q": "In the same stylesheet, without !important or layers: <code>.note { color: orange; }</code> comes before <code>p { color: blue; }</code>. A p with class note is…",
      "options": [
        "blue, because p is written later.",
        "orange, because .note is more specific.",
        "without a color, because the rules cancel out."
      ],
      "correct": 1,
      "feedback": {
        "correct": "The class has specificity (0,1,0); the p type has (0,0,1). Specificity decides first; order only decides a tie.",
        "wrong": "The class has specificity (0,1,0); the p type has (0,0,1). Specificity decides first; order only decides a tie."
      }
    },
    {
      "q": "A div has color: orange and a border. Its p has no rules of its own. What does the p normally inherit?",
      "options": [
        "The color, but not the border.",
        "Both color and border.",
        "The border, but not the color."
      ],
      "correct": 0,
      "feedback": {
        "correct": "color normally inherits; border does not. The parent’s frame is not duplicated on the child.",
        "wrong": "color normally inherits; border does not. The parent’s frame is not duplicated on the child."
      }
    },
    {
      "q": "Two spans have display: block. How are they arranged in normal flow with horizontal writing?",
      "options": [
        "Always side by side.",
        "Each starts on a new line.",
        "They take no space."
      ],
      "correct": 1,
      "feedback": {
        "correct": "display: block makes each box start a new line. This behavior does not need Flexbox.",
        "wrong": "display: block makes each box start a new line. This behavior does not need Flexbox."
      }
    },
    {
      "q": "A box has width: 100px, padding: 10px, border: 2px solid and box-sizing: content-box. How wide is it to the outer border?",
      "options": [
        "100px",
        "120px",
        "124px"
      ],
      "correct": 2,
      "feedback": {
        "correct": "100 + 10 + 10 + 2 + 2 = 124px. With border-box the 100px would include padding and border. Margins remain outside.",
        "wrong": "100 + 10 + 10 + 2 + 2 = 124px. With border-box the 100px would include padding and border. Margins remain outside."
      }
    },
    {
      "q": "An element has font-size: 20px and padding: 1em. How much padding is there on each side?",
      "options": [
        "16px, always.",
        "20px, because em padding uses the element’s own font.",
        "The font size of html."
      ],
      "correct": 1,
      "feedback": {
        "correct": "For padding, em uses the element’s own font size. In font-size, em uses the parent’s font size instead. rem uses the root html font size.",
        "wrong": "For padding, em uses the element’s own font size. In font-size, em uses the parent’s font size instead. rem uses the root html font size."
      }
    },
    {
      "q": "A flex container has flex-direction: column. Which axis does justify-content affect with horizontal writing?",
      "options": [
        "Horizontal, always.",
        "Vertical, because it is the main axis here.",
        "Both at once."
      ],
      "correct": 1,
      "feedback": {
        "correct": "justify-content affects the main axis. With column, in this example, that axis is vertical; align-items affects the cross axis.",
        "wrong": "justify-content affects the main axis. With column, in this example, that axis is vertical; align-items affects the cross axis."
      }
    },
    {
      "q": "A grid has grid-template-columns: 1fr 1fr and four children without explicit placement. How are they arranged?",
      "options": [
        "Four columns.",
        "Two columns and two rows.",
        "One column and four rows."
      ],
      "correct": 1,
      "feedback": {
        "correct": "The container defines two columns. The browser places two children in the first row and two in the second, following HTML order.",
        "wrong": "The container defines two columns. The browser places two children in the first row and two in the second, following HTML order."
      }
    },
    {
      "q": "The @media (min-width: 640px) condition is true when the viewport measures…",
      "options": [
        "639px.",
        "640px and above.",
        "Only exactly 640px."
      ],
      "correct": 1,
      "feedback": {
        "correct": "min-width includes the threshold. Below 640px the group’s rules do not apply; from 640px they join the other relevant rules.",
        "wrong": "min-width includes the threshold. Below 640px the group’s rules do not apply; from 640px they join the other relevant rules."
      }
    }
  ],
  "javascript-fondamentali": [
    {
      q: "What does JavaScript add to a page?",
      options: [
        "The structure: titles and paragraphs.",
        "The instructions: what to do when something happens.",
        "The colours and the spacing."
      ],
      correct: 1,
      feedback: {
        correct: "HTML describes the structure, CSS the look, JavaScript gives the instructions.",
        wrong: "Structure and look belong to HTML and CSS. JavaScript makes things happen."
      }
    },
    {
      q: "You need to count the passengers getting on. How do you create the variable?",
      options: [
        "let passengers = 0;",
        "const passengers = 0;",
        "passengers === 0;"
      ],
      correct: 0,
      feedback: {
        correct: "The number will change, so you need let.",
        wrong: "With const you could no longer change the number, and === only compares."
      }
    },
    {
      q: "What is \"10\" + 5?",
      options: [
        "15",
        "\"105\"",
        "An error"
      ],
      correct: 1,
      feedback: {
        correct: "In quotes 10 is a text, and + joins texts.",
        wrong: "\"10\" is a text: + does not add, it joins. To add you need Number(\"10\") + 5."
      }
    },
    {
      q: "Which one puts the city into the sentence?",
      options: [
        "\"Train to ${city}\"",
        "'Train to city'",
        "`Train to ${city}`"
      ],
      correct: 2,
      feedback: {
        correct: "The ${ } gaps only work between backticks.",
        wrong: "Between normal quotes the text stays as it is. You need backticks."
      }
    },
    {
      q: "What does return do in a function?",
      options: [
        "It hands the result to whoever called it.",
        "It starts the function again.",
        "It reloads the page."
      ],
      correct: 0,
      feedback: {
        correct: "The result goes back to the caller and the function ends there.",
        wrong: "return hands over a result and closes the function. It repeats and reloads nothing."
      }
    },
    {
      q: "The list is [\"milk\", \"apples\", \"rice\"]. How do you read “milk”?",
      options: [
        "shopping[1]",
        "shopping[0]",
        "shopping.milk"
      ],
      correct: 1,
      feedback: {
        correct: "Counting starts from zero: the first item is number 0.",
        wrong: "Positions start from 0, so shopping[1] is “apples”."
      }
    },
    {
      q: "You want a new list with only the prices under 10 euros. What do you use?",
      options: [
        "map",
        "find",
        "filter"
      ],
      correct: 2,
      feedback: {
        correct: "filter keeps only the items for which the answer is yes.",
        wrong: "map transforms every item and find gives back just one. To keep some of them there is filter."
      }
    },
    {
      q: "You write addEventListener(\"click\", ring()). What happens?",
      options: [
        "ring runs straight away, without waiting for the click.",
        "ring runs at every click.",
        "ring runs only at the second click."
      ],
      correct: 0,
      feedback: {
        correct: "The parentheses call the function immediately. Pass only its name.",
        wrong: "With parentheses the function is called straight away. Write ring, without parentheses."
      }
    },
    {
      q: "Why do you use event.preventDefault() when a form is sent?",
      options: [
        "To empty the fields.",
        "To stop the browser reloading the page.",
        "To check that the data is right."
      ],
      correct: 1,
      feedback: {
        correct: "That way your code handles the form, and the message stays visible.",
        wrong: "It does not empty or check anything: it stops the browser’s normal behaviour, which is reloading the page."
      }
    },
    {
      q: "What does await do?",
      options: [
        "It makes the code faster.",
        "It freezes the whole page.",
        "It waits for the result before moving to the next line."
      ],
      correct: 2,
      feedback: {
        correct: "The function pauses, while the page keeps responding.",
        wrong: "await pauses only that function until the result is ready. The rest of the page carries on."
      }
    }
  ],
  "deploy-base": [
    {
      q: "What does 'deploying' a website mean?",
      options: [
        "Writing the HTML code in your editor.",
        "The process of publishing and transferring the site's files to a web server so they are reachable on the internet.",
        "Buying a custom domain."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Deploying means physically moving your compiled code from your computer to a public server anyone can reach.",
        wrong: "No. It is the step that releases code from your local machine to a public server online."
      }
    },
    {
      q: "What is the difference between hosting and a domain?",
      options: [
        "Hosting is the physical space on the server where the files live; the domain is the text address (e.g. codedge.it) people use to reach them.",
        "Hosting is paid yearly, a domain is always free.",
        "The domain is the database, the hosting is the JavaScript code."
      ],
      correct: 0,
      feedback: {
        correct: "Exactly! Hosting is the 'house' your files live in, the domain is the 'doorbell' — the text name mapped to the IP — that lets people knock.",
        wrong: "No. Hosting stores and serves the files; the domain is the text address that makes them easy to find."
      }
    },
    {
      q: "What is a static website?",
      options: [
        "A site with no CSS animations or transitions.",
        "A site made of finished files (HTML, CSS, JS, images) served to the user exactly as they are, with no server-side processing.",
        "A site that only opens on a computer and not on a phone."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It needs no dynamic database at runtime (unlike WordPress or PHP): the server sends the client files exactly as they are.",
        wrong: "No. It means a site with no dynamic server-side logic. The files are pre-built and ready to serve."
      }
    },
    {
      q: "Which of these platforms is a good free choice for hosting static sites?",
      options: [
        "WordPress.com",
        "GitHub Pages, Netlify or Vercel.",
        "AWS EC2 with no configuration."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! These platforms hook into GitHub and run fast, automatic builds and deployments at no cost for static projects.",
        wrong: "No. GitHub Pages, Netlify and Vercel offer excellent automated static hosting for free."
      }
    },
    {
      q: "On a web server for static sites, which file is usually looked for by default in the root?",
      options: [
        "`main.js`",
        "`index.html`",
        "`home.css`"
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Web servers look for 'index.html' by default to load the landing page when no explicit resource is requested.",
        wrong: "No. The universal entry file servers look for is always 'index.html'."
      }
    },
    {
      q: "What is an SSL certificate (HTTPS) for?",
      options: [
        "Speeding up how fast the site's files download.",
        "Encrypting the connection between browser and server, which keeps data safe and helps how Google indexes the site.",
        "Hiding the source code from anyone inspecting the page."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It protects data in transit (passwords or form data, say) and stops Chrome from showing the red 'Not secure' warning.",
        wrong: "No. It ensures the data exchanged between user and server is encrypted, which improves both trust and SEO."
      }
    },
    {
      q: "What is DNS (the Domain Name System)?",
      options: [
        "The configuration files for browser extensions.",
        "The system that translates readable domain names (e.g. google.com) into the numeric IP addresses of the servers behind them.",
        "NPM packages used for building."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It works like the internet's phone book, turning names that are easy to remember into numeric IP coordinates.",
        wrong: "No. It translates text domains into the real server IPs they point at."
      }
    },
    {
      q: "In a modern app's deployment flow, what is the 'dist/' (or 'build/') folder for?",
      options: [
        "Holding backup copies of the unoptimised files.",
        "It holds the minified, optimised, ready-to-serve code produced by the build command, and it is the only folder to upload to the hosting.",
        "Configuring secret environment variables."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It is the distilled version of your source code. It is light, has no node_modules, and holds only what is needed online.",
        wrong: "No. It is the build's finish line: it holds the compressed, optimised files meant for publication."
      }
    },
    {
      q: "What is 'Continuous Deployment'?",
      options: [
        "Uploading files by hand through an FTP client every evening.",
        "An automated system that updates the live site every time you push new commits to the main branch on GitHub.",
        "Automatic renewal of your hosting subscription."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! You just run `git push` and the servers notice the change, rebuild and update the public site within seconds.",
        wrong: "No. It syncs and publishes online automatically from the code you push to GitHub."
      }
    },
    {
      q: "What is the risk of editing files directly on the production server (via FTP, for example)?",
      options: [
        "That your local computer suddenly shuts down.",
        "Falling out of sync with your local source code, so the next automatic deployment overwrites or loses those edits.",
        "That the user's browser refuses to open the page."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Those edits would be wiped out by the first automatic deployment from GitHub. The real source of truth must always live in Git.",
        wrong: "No. It risks breaking alignment with the repository, so the changes are lost at the next build."
      }
    }
  ],
  "accessibilita-web-base": [
    {
      q: "What does 'web accessibility' (a11y) mean?",
      options: [
        "Making a site usable only by people with an ultra-fast internet connection.",
        "Designing websites that anyone can use, including people with physical, cognitive, sensory or temporary disabilities.",
        "Protecting the site with passwords and secure login systems."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It means removing digital barriers so that blind, partially sighted, deaf and motor-impaired users can use the site too.",
        wrong: "No. It is digital inclusion: letting anyone, whatever their limitations, get through the site successfully."
      }
    },
    {
      q: "How does semantic HTML help accessibility?",
      options: [
        "It makes the code more colourful and easier to read in VS Code.",
        "It lets screen readers understand and announce the structure of the page (navigation, article, form and so on).",
        "It speeds up how fast the browser loads."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! A screen reader knows a `<button>` performs an action, while a `<div>` with a click handler is invisible to it.",
        wrong: "No. It gives the page a logical structure that assistive devices can recognise and read aloud."
      }
    },
    {
      q: "What is the main purpose of the 'alt' attribute on image tags?",
      options: [
        "Pointing at where the image file lives on the server.",
        "Providing a text alternative for the image, which screen readers announce to blind users.",
        "Setting how big the image appears on screen."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It lets someone who cannot see the image understand what it is there for and what it means on the page.",
        wrong: "No. It is the alternative text read aloud in place of the image for people using a screen reader."
      }
    },
    {
      q: "Why does the contrast between text colour and background need to be high enough?",
      options: [
        "To make the site comply with Apple's style guidelines.",
        "To keep text readable for people with visual impairments (colour blindness, for instance) or in bright sunlight.",
        "To reduce the monitor's battery usage."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Low contrast (light grey text on white, say) makes a site tiring for everyone to read, especially for partially sighted people or on a screen outdoors.",
        wrong: "No. It keeps the text comfortably readable for anyone and prevents eye strain."
      }
    },
    {
      q: "What does 'keyboard navigability' mean?",
      options: [
        "How fast the user can type.",
        "Being able to navigate and interact with everything on the site (links, buttons, forms) using only the Tab and Enter keys.",
        "Using keyboard shortcuts in VS Code."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Someone with a motor impairment may not be able to use a mouse. They need to do everything by tabbing from one control to the next.",
        wrong: "No. It lets people who have motor difficulties or do not use a mouse complete actions on the site with the keyboard alone."
      }
    },
    {
      q: "What is the visible 'focus' indicator (usually a coloured outline) on active elements for?",
      options: [
        "Decorating the page with random coloured borders.",
        "Showing keyboard users which element (link or button) is currently selected.",
        "Hiding the mouse cursor."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It is the keyboard's equivalent of the mouse pointer. Removing it makes it impossible to tell where you are.",
        wrong: "No. It is the visual pointer for the keyboard: it highlights the active element as you move with Tab."
      }
    },
    {
      q: "What are the WCAG (Web Content Accessibility Guidelines)?",
      options: [
        "The legal regulations for buying internet domains.",
        "The international reference standards defining what is required to make web content accessible.",
        "NPM packages for optimising CSS."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! They are the standards written by the W3C, split into levels (A, AA, AAA), used to measure legal accessibility compliance.",
        wrong: "No. They are the international technical specification for accessibility conformance."
      }
    },
    {
      q: "Why is removing the focus outline ('outline: none' or 'outline: 0') without a visual replacement such a serious mistake?",
      options: [
        "Because Vite will report a blocking compilation error.",
        "Because it makes the site unusable for keyboard users, who can no longer tell where they are on the page.",
        "Because it hurts the site's SEO on Google."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Hide the outline and keyboard users are navigating blind, which makes the site impractical. If you remove it, replace it with a custom `:focus` style.",
        wrong: "No. It blinds keyboard navigation and shuts out a significant group of users."
      }
    },
    {
      q: "In a form, why should every field be associated with a visible '&lt;label&gt;' tag?",
      options: [
        "It enlarges the field's clickable area and clearly communicates the input's purpose to screen readers.",
        "It colours the field's background when there is an error.",
        "It sends the data to the database encrypted."
      ],
      correct: 0,
      feedback: {
        correct: "Exactly! Clicking the label moves the cursor into the input, and a screen reader announces the label text as soon as the user reaches the field.",
        wrong: "No. It ties the descriptive text to its field, improving both the clickable area and how it is announced."
      }
    },
    {
      q: "What does the ARIA attribute 'aria-hidden=\"true\"' indicate?",
      options: [
        "That the element should be visually hidden from the screen for all users.",
        "That the element is purely decorative and should be ignored by screen readers so it does not cause confusion.",
        "That the element contains secret administration data."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! If an element (a decorative icon next to some text, say) adds no information, `aria-hidden=\"true\"` stops the screen reader announcing it pointlessly.",
        wrong: "No. It hides the element from the screen reader's accessibility tree while leaving it visible on screen."
      }
    }
  ],
  "seo-tecnico-base": [
    {
      q: "What is SEO (Search Engine Optimization)?",
      options: [
        "The process of writing JavaScript to turn a site into a PWA.",
        "The set of techniques for optimising a site to improve its visibility and ranking in organic search results.",
        "A security protocol for protecting user data."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It helps engines like Google understand what your site is about, so it shows up for people searching related terms.",
        wrong: "No. It improves the site's relevance and position in the unpaid results of search engines."
      }
    },
    {
      q: "Why is the '&lt;title&gt;' tag considered one of the most important SEO elements?",
      options: [
        "Because it sets the font colour of the main heading.",
        "Because it appears in Google's results as the clickable title and states clearly what the page is about.",
        "Because it is the only strictly mandatory HTML tag."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It is the first element crawlers read and the first thing a user's eye lands on in the results.",
        wrong: "No. It is the blue clickable title shown by search engines, and it is crucial both for attracting clicks and for indexing."
      }
    },
    {
      q: "What is the meta description tag for?",
      options: [
        "Giving Google a summary of the page, which often appears as the snippet under the title in search results.",
        "Loading preconnected Google fonts.",
        "Setting the site's cover image."
      ],
      correct: 0,
      feedback: {
        correct: "Exactly! Even though it does not directly affect ranking maths, a good description is what persuades people to click your link.",
        wrong: "No. It is the grey descriptive text shown under the blue title in Google's results."
      }
    },
    {
      q: "What is the 'canonical' tag (&lt;link rel=\"canonical\" href=\"...\"&gt;)?",
      options: [
        "A tag that makes the site work on mobile devices.",
        "A signal to search engines declaring a page's official URL, which prevents duplicate-content problems.",
        "The tag that links the main CSS stylesheet."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! If a page is reachable from several URLs, the canonical tells Google which one to index, avoiding trouble over duplicated text.",
        wrong: "No. It specifies the preferred main URL, which heads off the duplicate-content problem."
      }
    },
    {
      q: "What is a website's sitemap?",
      options: [
        "An interactive graphical map to stop users getting lost.",
        "An XML file listing the site's URLs to help search engine crawlers find and index the pages.",
        "The schema of the server's MySQL database."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It is the site's index, written for Google. It flags that each page exists, which speeds up indexing.",
        wrong: "No. It is an XML data file listing the addresses of the live pages to make life easier for search engines."
      }
    },
    {
      q: "What is the 'robots.txt' file for?",
      options: [
        "Blocking hacker attacks on the server.",
        "Giving search engine crawlers instructions about which areas or pages of the site they should not crawl.",
        "Configuring the automatic replies of a support chat."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It restricts access to private or administrative folders (`/admin/`, for example), which also saves crawl budget.",
        wrong: "No. It is the guide for crawlers, defining which parts of the site should not be explored or catalogued."
      }
    },
    {
      q: "What are 'social cards' (the Open Graph protocol)?",
      options: [
        "Special credit cards for buying things on social networks.",
        "Metadata (title, description, image) defining how your site's link looks when it is shared on social platforms.",
        "The icons used in the menu bar."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! They set the og:title, og:image and similar tags, controlling how links look when sent on WhatsApp, Facebook or Telegram.",
        wrong: "No. They handle the visual preview metadata shown when a link is shared on social platforms."
      }
    },
    {
      q: "How does loading performance (site speed) affect SEO?",
      options: [
        "It has no effect at all; Google only evaluates text.",
        "A slow site gives a poor experience, pushes the bounce rate up, and is penalised by Google in the rankings.",
        "It speeds up indexing at the expense of security."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Google made loading speed (Core Web Vitals) an official ranking factor.",
        wrong: "No. Slowness ruins the browsing experience and leads directly to a penalty in SEO rankings."
      }
    },
    {
      q: "What is Google Search Console?",
      options: [
        "A Chrome extension for editing SEO tags.",
        "A free Google tool for monitoring your site's presence, indexing, errors and search traffic.",
        "The cloud server Google's search engine runs on."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It warns you about unindexed pages and crawl errors, and shows you which keywords people use to find you.",
        wrong: "No. It is Google's diagnostic dashboard for monitoring and improving real organic indexing."
      }
    },
    {
      q: "What does 'mobile-friendly SEO' mean?",
      options: [
        "Building a mobile app that people download from the Google and Apple stores.",
        "Designing and optimising the site so it reads and navigates perfectly on a phone — a fundamental criterion for Google's indexing.",
        "Adding a dialling code to your contact details."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Google crawls mobile-first: it analyses the site starting from the phone version. If that version reads badly, the site will not climb.",
        wrong: "No. It means optimising the site's usability and loading for browsing on a phone."
      }
    }
  ],
  "github-operativo": [
    {
      q: "What is the difference between Git and GitHub?",
      options: [
        "None, they are two names for the same thing.",
        "Git is a program on your computer, GitHub is a site that hosts projects.",
        "GitHub is the new version of Git."
      ],
      correct: 1,
      feedback: {
        correct: "The camera and the online album.",
        wrong: "Git saves versions on your computer. GitHub keeps a copy online."
      }
    },
    {
      q: "You have just made a commit. Is it on GitHub yet?",
      options: [
        "Yes, always.",
        "Only if the repository is public.",
        "No, you need git push."
      ],
      correct: 2,
      feedback: {
        correct: "The commit saves on your computer, the push sends it.",
        wrong: "A commit stays on your computer until you run git push."
      }
    },
    {
      q: "Your push is refused because there is a commit online you do not have. What do you do?",
      options: [
        "git pull, then git push again.",
        "git push --force.",
        "Delete the repository."
      ],
      correct: 0,
      feedback: {
        correct: "First get the latest, then send yours.",
        wrong: "Forcing would wipe out other people’s work. Run git pull first."
      }
    },
    {
      q: "What is a pull request for?",
      options: [
        "Downloading a project.",
        "Proposing changes and discussing them before joining them.",
        "Changing your password."
      ],
      correct: 1,
      feedback: {
        correct: "It is the colour sample you show before painting.",
        wrong: "It says “I made this, shall we join it?” and lets you review it together."
      }
    },
    {
      q: "You find a problem in the project and want to remember it. What do you open?",
      options: [
        "An issue.",
        "A fork.",
        "A new account."
      ],
      correct: 0,
      feedback: {
        correct: "It is the note on the fridge, with room to talk about it.",
        wrong: "Problems and ideas are noted in issues."
      }
    },
    {
      q: "You want to improve a project that is not yours. Where do you start?",
      options: [
        "With git push to their repository.",
        "With a fork on your account.",
        "With GitHub Pages."
      ],
      correct: 1,
      feedback: {
        correct: "You work on your copy, then propose the changes with a pull request.",
        wrong: "You cannot write to someone else’s project. Fork it, work there and then propose."
      }
    },
    {
      q: "What does git clone do?",
      options: [
        "It brings a copy of the project to your computer, with its history.",
        "It creates a branch.",
        "It duplicates a file."
      ],
      correct: 0,
      feedback: {
        correct: "And it is already linked to GitHub.",
        wrong: "git clone downloads the whole repository into a new folder."
      }
    },
    {
      q: "You uploaded a secret key by mistake. What is the first thing to do?",
      options: [
        "Delete the file and make another commit.",
        "Cancel the key and create a new one.",
        "Wait for someone to notice."
      ],
      correct: 1,
      feedback: {
        correct: "The old key stays in the history, so it must be made useless.",
        wrong: "Deleting the file is not enough: the history still shows it. Cancel the key at once."
      }
    },
    {
      q: "What does GitHub Pages do?",
      options: [
        "It counts visits.",
        "It writes the README.",
        "It publishes a site made of HTML, CSS and JavaScript."
      ],
      correct: 2,
      feedback: {
        correct: "And every push updates it.",
        wrong: "Pages shows your repository as a real site, for free."
      }
    },
    {
      q: "What are Actions?",
      options: [
        "Automatic jobs that start, for example, at every push.",
        "Keyboard shortcuts.",
        "Comments on pull requests."
      ],
      correct: 0,
      feedback: {
        correct: "They test the code or publish the site for you.",
        wrong: "They are automatic jobs: for example checking the code at every push."
      }
    }
  ],
  "git-pratico-senza-panico": [
    {
      q: "What is Git for?",
      options: [
        "Putting a site online.",
        "Saving versions of a project so you can go back.",
        "Writing code faster."
      ],
      correct: 1,
      feedback: {
        correct: "It is your project’s diary: every page is a point you can return to.",
        wrong: "Git keeps the history of your files. Publishing is a job for other tools."
      }
    },
    {
      q: "You edited a file but gave no command. Where is the change?",
      options: [
        "On the desk (working tree).",
        "On the tray (staging area).",
        "In the archive (repository)."
      ],
      correct: 0,
      feedback: {
        correct: "Git can see it, but has not saved it yet.",
        wrong: "Without git add and git commit the change stays on the desk."
      }
    },
    {
      q: "What does git add do?",
      options: [
        "It saves for good.",
        "It puts the change on the tray, ready for the commit.",
        "It creates a new file."
      ],
      correct: 1,
      feedback: {
        correct: "You choose what goes into the next commit.",
        wrong: "git add only prepares. It is git commit that saves."
      }
    },
    {
      q: "You have lost track of where you are. Which command do you use?",
      options: [
        "git status",
        "git reset --hard",
        "git init"
      ],
      correct: 0,
      feedback: {
        correct: "It changes nothing and tells you everything.",
        wrong: "When in doubt, git status: it only looks, with no risk."
      }
    },
    {
      q: "Which commit message will help you in six months?",
      options: [
        "“various changes”",
        "“ok”",
        "“Add the phone number”"
      ],
      correct: 2,
      feedback: {
        correct: "It says what changed, in a few words.",
        wrong: "A good message is a clear label: it says what the change does."
      }
    },
    {
      q: "Why create a branch?",
      options: [
        "To try something without touching the good version.",
        "To take up less space.",
        "To delete the history."
      ],
      correct: 0,
      feedback: {
        correct: "It is a parallel road: main stays as it is.",
        wrong: "A branch lets you work on the side, leaving main untouched."
      }
    },
    {
      q: "You want to bring the menu branch into main. What do you do?",
      options: [
        "Go to menu and type git merge main.",
        "Go to main and type git merge menu.",
        "Delete main."
      ],
      correct: 1,
      feedback: {
        correct: "First go where the work must arrive, then name the other branch.",
        wrong: "It is the other way round: you must be on the branch that receives, which is main."
      }
    },
    {
      q: "Git reports a conflict. What does it mean?",
      options: [
        "The project is ruined.",
        "Two branches changed the same spot and you have to choose.",
        "You are offline."
      ],
      correct: 1,
      feedback: {
        correct: "Pick the right version, then git add and git commit.",
        wrong: "Nothing is broken: Git does not know which version you want, so it asks."
      }
    },
    {
      q: "The wrong commit is already online. How do you undo it?",
      options: [
        "git restore",
        "git revert",
        "Delete the folder."
      ],
      correct: 1,
      feedback: {
        correct: "It adds an opposite commit and the history stays the same for everyone.",
        wrong: "git restore works before the commit. After it, and above all online, use git revert."
      }
    },
    {
      q: "What do you put in the .gitignore file?",
      options: [
        "Commits to forget.",
        "Branch names.",
        "What Git should not save, such as node_modules and .env."
      ],
      correct: 2,
      feedback: {
        correct: "Things that can be recreated, and secret things.",
        wrong: "It lists the files to leave out: passwords, keys and folders that can be recreated."
      }
    }
  ],
  "ai-sviluppo-solido": [
    {
      q: "What is the main risk of relying blindly on AI code generation?",
      options: [
        "That your text editor uninstalls itself.",
        "Introducing latent logic bugs, redundant code or security holes without noticing, because nobody reviewed it critically.",
        "Paying excessive internet traffic charges."
      ],
      correct: 1,
      feedback: {
        correct: "A plausible answer may still miss the expected behaviour or project context. Check it before adding it.",
        wrong: "Generated code can look correct and still contain bugs, unhandled cases or security risks."
      }
    },
    {
      q: "What makes an AI request useful during software development?",
      options: [
        "Filling in the AI's support forms.",
        "Describe the expected result, provide relevant context and state the constraints that matter.",
        "Installing AI servers on your computer."
      ],
      correct: 1,
      feedback: {
        correct: "A clear request reduces the decisions left to the assistant; you still need to check the answer.",
        wrong: "Goal, context and relevant constraints help the assistant understand what you need."
      }
    },
    {
      q: "How can an AI assistant help with your work?",
      options: [
        "By letting it write whole code files that you never inspect.",
        "It can explain code, draft a change or look for problems while you check whether the result fits the project.",
        "By using it only for Google searches."
      ],
      correct: 1,
      feedback: {
        correct: "An assistant can help with different tasks, but compare the result with the expected behaviour and verify it.",
        wrong: "An assistant can propose work; it cannot certify by itself that the result is right for the project."
      }
    },
    {
      q: "Why does giving the AI 'context' matter when you make a request?",
      options: [
        "To stop the AI's server timing out.",
        "So the AI can generate code compatible with your project's stack, conventions and specific architecture.",
        "To make the chat respond faster."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! With no context, the AI proposes generic answers that may not work, or may clash with your code's rules.",
        wrong: "No. It lets you get code consistent with the libraries and structure already in use."
      }
    },
    {
      q: "What does 'critical review' of AI-generated code mean?",
      options: [
        "Sending the code to a senior colleague before deploying.",
        "Check the change against the goal, review relevant cases and run appropriate checks before integrating it.",
        "Using an automatic debugger."
      ],
      correct: 1,
      feedback: {
        correct: "Check the change against the goal, important cases and relevant checks before integrating it.",
        wrong: "Review means understanding the change's impact and checking that the expected behaviour holds."
      }
    },
    {
      q: "What are constraints ('use vanilla JS only', 'no external libraries') for in a prompt?",
      options: [
        "Reducing the carbon footprint of the AI's server.",
        "Steering the AI towards solutions that comply with the project's rules and limits, and away from unnecessary code.",
        "Speeding up Vite's builds."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! They narrow the space of possible answers, so the AI does not propose unwanted dependencies or incompatible methods.",
        wrong: "No. They force the AI to produce answers that comply with the project's predefined technical specifications."
      }
    },
    {
      q: "What is a good practice for solving a complex bug with the AI's help?",
      options: [
        "Pasting the whole project into the AI chat with no explanation.",
        "Isolating the bug, supplying the relevant snippet, describing the expected behaviour and pasting the exact terminal error.",
        "Ignoring the AI and rewriting the code from scratch."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Clean data — the source code plus the exact compiler error — lets the AI locate the problem far faster.",
        wrong: "No. Isolating the problem and supplying the error log is the best way to steer the AI towards a solution."
      }
    },
    {
      q: "What is the difference between MCP and a skill?",
      options: [
        "MCP provides reusable instructions; a skill connects the assistant to external services.",
        "MCP connects an AI application to external data or tools; a skill describes a reusable procedure.",
        "They are two names for the same feature."
      ],
      correct: 1,
      feedback: {
        correct: "MCP provides connections to tools or data; a skill explains how to complete a workflow. Always check access and permissions.",
        wrong: "MCP connects to tools and data; a skill provides instructions and resources for a procedure."
      }
    },
    {
      q: "How can AI support writing unit tests?",
      options: [
        "By running the tests on remote servers in real time.",
        "By quickly generating test cases and covering different scenarios (edge cases, invalid input) based on the code you supply.",
        "By removing the need to run a build at all."
      ],
      correct: 1,
      feedback: {
        correct: "It can suggest test cases, but you need to check and run them to see whether they catch the problems.",
        wrong: "Generated tests are suggestions: check they cover the required behaviour, then run them."
      }
    },
    {
      q: "If you are learning, how can you use AI without skipping the learning?",
      options: [
        "Ignoring it as a passing fad with no practical use.",
        "Ask it to explain a concept, try an exercise and check whether you can apply the idea to a similar case.",
        "Delegating every design decision so you can program without studying."
      ],
      correct: 1,
      feedback: {
        correct: "Using the answer as an explanation, then trying it yourself, helps you check whether you understood.",
        wrong: "Copying a solution without understanding it does not show that you can apply the concept."
      }
    }

  ],
  "vscode-essenziale": [
    {
      q: "What is the Command Palette's main purpose in VS Code?",
      options: [
        "Changing the operating system's colour theme.",
        "Reaching any editor command, setting or action quickly by typing a search.",
        "Starting a voice call with other developers."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! The Command Palette gathers every command in VS Code and its extensions into one convenient search bar.",
        wrong: "No. It is for reaching VS Code's internal commands, settings and actions."
      }
    },
    {
      q: "Which key combination opens the Command Palette on Windows/Linux?",
      options: [
        "Ctrl + Alt + Del",
        "Ctrl + Shift + P (or F1)",
        "Ctrl + S"
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! The classic combination is Ctrl+Shift+P (Cmd+Shift+P on macOS). F1 works too.",
        wrong: "No. Ctrl+S saves the current file, and Ctrl+Alt+Del is for system options."
      }
    },
    {
      q: "What is a 'workspace' in VS Code?",
      options: [
        "A project folder opened in the editor, containing all its files and related configuration.",
        "An extension for sharing your screen.",
        "A paid Microsoft cloud service."
      ],
      correct: 0,
      feedback: {
        correct: "Exactly! Opening a folder as a workspace lets VS Code index the files, run global searches and store project-specific settings.",
        wrong: "No. It is simply your project's main folder, opened inside the editor."
      }
    },
    {
      q: "What is the integrated terminal in VS Code for?",
      options: [
        "Browsing the internet without a browser.",
        "Running system commands, builds and npm scripts straight from the editor without switching windows.",
        "Chatting with the AI assistant."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It saves you constantly switching applications to run things like 'npm run dev' or Git commands.",
        wrong: "No. It is for running command lines and development tools in the current project directory."
      }
    },
    {
      q: "What is the best practice for installing extensions in VS Code?",
      options: [
        "Installing every recommended extension to climb the rankings.",
        "Installing only the extensions your workflow genuinely needs, keeping the editor light.",
        "Installing only extensions made by Microsoft."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Hundreds of idle extensions slow down VS Code's startup and eat RAM. Install only what you actually use.",
        wrong: "No. Too many extensions weigh the editor down and hurt its performance. Keep them to a minimum."
      }
    },
    {
      q: "What does Quick Open (Ctrl + P) do?",
      options: [
        "Opens the editor in full-screen mode.",
        "Finds and opens any file in the project quickly, by typing its name.",
        "Deletes temporary files."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Ctrl+P (Cmd+P on Mac) lets you jump between the project's files by typing just a few letters of the name.",
        wrong: "No. It is the fastest way to find and jump to a specific file in the open folder."
      }
    },
    {
      q: "What does the Prettier extension do in VS Code?",
      options: [
        "Translates code comments into English.",
        "Formats code automatically so it is tidy and consistent according to standard rules.",
        "Checks for logic bugs before the code runs."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! On save it normalises spacing, commas, line breaks and alignment, taking that tedious job off your hands.",
        wrong: "No. It is a code formatter: it does not detect logic errors and it does not translate anything."
      }
    },
    {
      q: "What is the Source Control panel in VS Code for?",
      options: [
        "Storing media files.",
        "Handling Git operations (add, commit, branch) through a graphical interface.",
        "Compiling CSS stylesheets."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It lets you stage changes, write commit messages and push/pull graphically, without touching the terminal.",
        wrong: "No. It is for interacting with Git visually, to track and save your code changes."
      }
    },
    {
      q: "What happens if you use Alt + Click (or Option + Click on Mac) in a code file?",
      options: [
        "The selected line is deleted.",
        "Multiple cursors are created, so you can type in several different places at once.",
        "The language's online documentation opens."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Multiple cursors are superb for making identical edits across several lines at the same moment.",
        wrong: "No. It places an extra cursor at each click, letting you type in parallel."
      }
    },
    {
      q: "What is the Problems panel at the bottom of VS Code for?",
      options: [
        "Reporting the computer's internet connection problems.",
        "Showing syntax errors and warnings detected in the open files, in real time.",
        "Sending bug reports to the VS Code team."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! It collects everything the code linters flag, so you can fix it before the build.",
        wrong: "No. It detects and displays compilation and formatting errors in the files active in your editor."
      }
    }
  ],
  "html-fondamentali": [
    {
      q: "What is the main purpose of semantic HTML?",
      options: [
        "Defining the colour, arrangement and visual style of a page's elements.",
        "Describing the meaning and role of the various pieces of content (headings, articles, menus) for browsers and search engines.",
        "Adding motion effects and interactivity on mouse click."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Semantic HTML clarifies the structural meaning of content (an &lt;article&gt; tag marks a real article), which helps Google index it and improves accessibility.",
        wrong: "Not quite. Visual styling belongs to CSS and interactivity to JavaScript. Semantic HTML describes the structural meaning of the data."
      }
    },
    {
      q: "What is the correct rule when you nest one tag inside another?",
      options: [
        "Text-level tags (bold, italic) can go inside structural tags (paragraphs, containers).",
        "Large structural tags (headings, whole paragraphs) can go inside small inline text elements such as a span.",
        "There are no rules; tags can be crossed freely with no particular closing order."
      ],
      correct: 0,
      feedback: {
        correct: "Exactly! Text-level tags (&lt;strong&gt;, &lt;em&gt;) always go inside structural containers (&lt;p&gt;, &lt;div&gt;), never the other way round. And the tag opened last must always be closed first.",
        wrong: "Wrong. You cannot put large elements (headings, div blocks) inside small text-level tags. And tags can never be crossed: the last tag opened must be the first one closed."
      }
    },
    {
      q: "What happens if you add an image to your code and leave out the alt attribute?",
      options: [
        "The browser refuses to load the image and shows a black error screen.",
        "Vite blocks the build, reporting an unrecoverable syntax error.",
        "The site becomes inaccessible to screen reader users (people with visual impairments) and is penalised in search results."
      ],
      correct: 2,
      feedback: {
        correct: "Exactly! A missing or badly written 'alt' attribute stops screen readers describing the image to people who cannot see it, and limits how the site is indexed by Google.",
        wrong: "Not quite. The browser will still load the image and Vite will build without errors, but you will have done serious harm to the site's accessibility and SEO."
      }
    },
    {
      q: "What is the correct use of the line-break tag &lt;br&gt;?",
      options: [
        "Spacing two paragraphs apart or creating empty vertical gaps in the layout for visual reasons.",
        "Forcing a line break inside the same block of text (for addresses or poems, say).",
        "Creating a decorative horizontal rule to separate two chapters."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! The &lt;br&gt; tag is only for breaking a line within text. To space visual elements apart, use margins and padding in CSS.",
        wrong: "No. Using &lt;br&gt; to space elements out is a common mistake; visual spacing must be handled exclusively with CSS margins."
      }
    },
    {
      q: "In HTML, how should the heading hierarchy (&lt;h1&gt; to &lt;h6&gt;) be handled?",
      options: [
        "According to the visual size of the text you want on screen.",
        "In logical numeric order (h1 -> h2 -> h3), starting from a single main &lt;h1&gt; per page.",
        "Using only &lt;h1&gt; headings to maximise relevance on Google."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Headings structure the page logically, like a book's table of contents. Font size is set with CSS.",
        wrong: "Wrong. Choosing heading tags by visual size wrecks the site's accessibility. The hierarchy must follow a logical order (h1 -> h2 -> h3)."
      }
    },
    {
      q: "What is the main difference between the &lt;head&gt; section and the &lt;body&gt;?",
      options: [
        "The &lt;head&gt; holds invisible information and metadata; the &lt;body&gt; holds everything visible on screen.",
        "The head is for loading the CSS stylesheet, while the body is only for JavaScript.",
        "The head is downloaded after the body, to speed up loading."
      ],
      correct: 0,
      feedback: {
        correct: "Exactly! The head holds metadata, stylesheets, fonts and settings used by browsers and search engines. The body holds what the user sees and interacts with.",
        wrong: "Not correct. The head holds structural information invisible to the user, and it is loaded before the body to establish the basic rules."
      }
    },
    {
      q: "Which of these links is the correct use of a relative link?",
      options: [
        "&lt;a href='https://google.com'&gt;Google&lt;/a&gt;",
        "&lt;a href='/tutorials/css-fundamentals/'&gt;CSS fundamentals&lt;/a&gt;",
        "&lt;a href='mailto:info@example.com'&gt;Write to us&lt;/a&gt;"
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! A relative link points at a resource on the same domain without repeating the site's name (e.g. '/about/').",
        wrong: "No. A URL beginning with 'https://' is an absolute link (it points outwards), and 'mailto:' is an email link."
      }
    },
    {
      q: "What are the generic &lt;div&gt; (block) and &lt;span&gt; (inline) tags for?",
      options: [
        "Defining important semantic sections of text, such as articles or biographies.",
        "Acting as neutral boxes and containers for applying CSS styles or JavaScript logic.",
        "Embedding images, video and media files in the page."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! Div (block) and span (inline) are neutral tags with no semantic meaning, ideal for grouping elements for styling or scripting.",
        wrong: "No. They carry no semantic meaning (unlike article, section or strong), and they are not for loading media."
      }
    },
    {
      q: "Which of these tags is self-closing?",
      options: [
        "&lt;p&gt; (paragraph)",
        "&lt;img&gt; (image)",
        "&lt;ul&gt; (list)"
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! The &lt;img&gt; tag encloses no text and is self-closing, taking its source from the 'src' attribute.",
        wrong: "Wrong. The &lt;p&gt; and &lt;ul&gt; tags always need their closing tag (&lt;/p&gt; and &lt;/ul&gt;)."
      }
    },
    {
      q: "What is the correct way to connect a &lt;label&gt; to an &lt;input&gt; field in a form?",
      options: [
        "Give both elements the same value for the 'name' attribute.",
        "Use the 'for' attribute on the label, with the same value as the input's 'id'.",
        "Place the label straight after the input, with no connection in the code."
      ],
      correct: 1,
      feedback: {
        correct: "Exactly! The label's 'for' attribute must exactly match the input's id. That is what lets screen readers associate the text with its field.",
        wrong: "No. The 'name' attribute identifies the data sent to the server, while for accessibility and interaction you must use for/id."
      }
    }
  ]
};
