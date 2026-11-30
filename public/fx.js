(function(){
var d=document,h=d.querySelector('.site-header.over');
if(h){var f=function(){h.classList.toggle('scrolled',window.scrollY>24)};f();window.addEventListener('scroll',f,{passive:true});}
if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
var sel='.head,.split>*,.pc,.pcard,.also,.wrow>*,.doc>*,.plan,.table-wrap,.fee-notes>*,.half-panel>*,.photo-band .wrap>*,.rows .row,a.card,.contact-grid>*,.worknote,.foot>*';
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{rootMargin:'0px 0px -8% 0px',threshold:.08});
var vh=window.innerHeight;
[].forEach.call(d.querySelectorAll(sel),function(el){
if(el.closest('.hero')||(el.parentElement&&el.parentElement.closest('.rv')))return;
if(el.getBoundingClientRect().top<vh*.92)return;
var i=[].indexOf.call(el.parentElement.children,el);
el.style.setProperty('--d',(Math.min(i,3)*.11)+'s');
el.classList.add('rv');io.observe(el);});
})();
