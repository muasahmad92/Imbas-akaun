const publicURL = new URL('./', location.href).href;
const installButton = document.getElementById('install');
const shareButton = document.getElementById('share');
const helpDialog = document.getElementById('shareHelp');
const standalone = window.matchMedia('(display-mode: standalone)');
let installEvent;
function checkInstalled(){
 installButton.hidden=standalone.matches || !!navigator.standalone;
}
checkInstalled();
standalone.addEventListener?.('change',checkInstalled);
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();
 installEvent=event;
});
window.addEventListener('appinstalled',()=>{installButton.hidden=true;installEvent=null});
installButton.onclick=async()=>{
 if(installEvent){
  const pending=installEvent;
  installEvent=null;
  try{await pending.prompt();await pending.userChoice;return}catch{}
 }
 document.getElementById('installHelp').showModal();
};
shareButton.onclick=async()=>{
 if(navigator.share){
  try{await navigator.share({title:'Imbas Akaun',url:publicURL});return}
  catch(error){if(error.name==='AbortError')return}
 }
 const address=document.getElementById('publicURL');
 address.value=publicURL;
 const copy=document.getElementById('copy');
 copy.textContent='Salin pautan';
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(publicURL);copy.textContent='Disalin ✓'}
  catch{address.select();copy.textContent='Tekan lama untuk salin'}
 };
 helpDialog.showModal();
 address.select();
};
