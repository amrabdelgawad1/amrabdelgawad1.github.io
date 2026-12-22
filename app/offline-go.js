// H12: opening the installed app with no internet goes to the saved library (the portal itself needs a connection to sign you in).
if (navigator.onLine === false) location.replace('offline.html');
