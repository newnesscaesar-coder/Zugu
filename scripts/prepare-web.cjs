// Package the current app source (not the stale historical copies) for Capacitor.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const www = path.join(root,'www');
fs.mkdirSync(www,{recursive:true});
const files = [
  'index.html','app-config.js','app-extras.js','app-extras.css','app-update.js',
  'home-dark-reference.css','dark-theme.css','navigation-refinements.css',
  'sidebar.js','sidebar.css','ride-picker.js','ride-picker.css','policy-data.js',
  'hire-catalogue.js','hire-catalogue.css','heavy-machinery.js','heavy-machinery.css',
  'ios-compatibility.js','ios-compatibility.css','ios-build-config.js'
];
for(const name of files) fs.copyFileSync(path.join(root,name),path.join(www,name));
fs.cpSync(path.join(root,'assets'),path.join(www,'assets'),{recursive:true,force:true});
