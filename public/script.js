(function(){
var nav=document.getElementById('navLinks');
document.querySelectorAll('a[href^="#"]').forEach(function(a){a.addEventListener('click',function(e){var href=a.getAttribute('href');if(!href||href==='#')return;var t=document.querySelector(href);if(t){e.preventDefault();t.scrollIntoView({behavior:'smooth'});if(nav)nav.classList.remove('open')}})});
var form=document.getElementById('quoteForm');if(!form)return;
var btn=document.getElementById('quoteSubmit'),statusEl=document.getElementById('formStatus');
var NOTIFY='https://formsubmit.co/ajax/harry@thego2guys.uk';
var MAX_FILES=10,MAX_FILE=25*1024*1024,MAX_TOTAL=90*1024*1024;
function show(msg,ok){statusEl.textContent=msg;statusEl.className='form-status show '+(ok?'ok':'err');}
function busy(on,label){btn.disabled=on;btn.textContent=label||'Send Request';}
form.addEventListener('submit',function(e){
e.preventDefault();statusEl.className='form-status';
var d=new FormData(form);
var name=String(d.get('name')||'').trim(),email=String(d.get('email')||'').trim(),service=String(d.get('service')||''),message=String(d.get('message')||'').trim();
if(!name||!email||!service||!message){show('Please fill in your name, email, service and project details.',false);return;}
if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){show('Please enter a valid email address.',false);return;}
var files=document.getElementById('file').files,total=0;
if(files.length>MAX_FILES){show('Please upload no more than 10 files.',false);return;}
for(var i=0;i<files.length;i++){if(files[i].size>MAX_FILE){show(files[i].name+' is over 25MB. Please email it or send a WeTransfer link.',false);return;}total+=files[i].size;}
if(total>MAX_TOTAL){show('Total upload is over 90MB. Please email the larger files or send a WeTransfer link.',false);return;}
busy(true,files.length?'Uploading drawings...':'Sending...');
fetch('/api/enquiry',{method:'POST',body:d}).then(function(r){return r.json().then(function(j){if(!r.ok||!j.ok)throw new Error(j.error||'Upload failed');return j;});}).then(function(j){
if(j.id==='ignored')return {ok:true};
busy(true,'Sending...');
var payload={
_subject:'New quote request: '+service+' - '+name,
_template:'table',
_captcha:'false',
Name:name,
Company:String(d.get('company')||''),
email:email,
Phone:String(d.get('phone')||''),
Service:service,
'Project details':message,
'Referred by':String(d.get('referrer')||'')||'None',
Source:String(d.get('source')||'')||'Website',
Drawings:j.links.length?j.links.join('\n'):'None uploaded',
Reference:j.id
};
return fetch(NOTIFY,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(payload)}).then(function(r){if(!r.ok)throw new Error('notify');return r.json();}).then(function(res){if(!res||String(res.success)!=='true')throw new Error('notify');return {ok:true};});
}).then(function(){
form.reset();busy(false);
if(window.g2gLead)window.g2gLead(service);
show('Thanks '+name.split(' ')[0]+', your request has been sent. We will be in touch within 24 hours.',true);
}).catch(function(err){
busy(false);
var m=err&&err.message&&err.message!=='notify'&&err.message!=='Failed to fetch'?err.message:'Sorry, something went wrong sending your request. Please email hello@thego2guys.uk or call 0151 662 1274.';
show(m,false);
});
});
})();