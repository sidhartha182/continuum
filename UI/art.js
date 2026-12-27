function art(){
 let seed=7,R=()=> (seed=seed*16807%2147483647)/2147483647
 const night=document.body.classList.contains('dark')
 const layer=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>'
 const ridge=(x,y,w,h,c)=>layer('M'+x+' '+y+'l'+w*.5+' -'+h+'l'+w*.5+' '+h+'Z',c)
 return `<svg class="art" viewBox="0 0 680 200" preserveAspectRatio="none" aria-hidden="true"><defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${night?'#102636':'#a4dcd9'}"/><stop offset=".68" stop-color="${night?'#407979':'#ffdfac'}"/></linearGradient>
 <linearGradient id="veil"><stop offset=".29" stop-color="var(--sky)"/><stop offset=".49" stop-color="var(--sky)" stop-opacity=".93"/><stop offset=".8" stop-color="var(--sky)" stop-opacity="0"/></linearGradient>
 </defs>
 <path fill="url(#sky)" d="M0 0h680v200H0z"/>
 <circle cx="542" cy="71" r="49" fill="#fffacd" opacity=".2"/><circle cx="542" cy="71" r="31" fill="${night?'#c3ece2':'#fff7ce'}"/>
 <g fill="#ffffff95">${Array.from({length:night?53:12},()=>night?'<circle cx="'+(R()*340+340)+'" cy="'+R()*77+'" r="'+R()*1.5+'"/>':'<rect x="'+(R()*300+330)+'" y="'+(R()*66+16)+'" rx="3" width="'+(R()*48+10)+'" height="2"/>').join('')}</g>
 ${layer('M250 128L370 66L437 100L496 63L569 116L645 47L687 84V163H250',night?'#376072':'#87b5b0')}
 ${layer('M460 86L496 63L526 85L500 76L495 81L483 76Z M606 82L645 47L680 79L652 66L647 73L637 62Z',night?'#779da1':'#f4f4dd')}
 ${layer('M230 155L350 92L414 114L457 93L534 130L600 84L647 117L680 60V170H230',night?'#184151':'#548e8d')}
 ${layer('M200 126H680V200H200',night?'#336c74':'#89c6bb')}
 ${layer('M520 126L553 126L573 193L502 193Z','#fff6c52e')}
 ${Array.from({length:54},()=>'<rect x="'+(345+R()*300)+'" y="'+(127+R()*71)+'" rx="1" width="'+(4+R()*26)+'" height="1.5" fill="#ffead090"/>').join('')}
 ${layer('M304 105L442 128L518 140L304 140Z M680 85L535 147L680 147Z','#2d6468')}
 ${layer('M680 126Q620 145 594 170T437 201H680Z M302 168Q422 162 480 189L568 200H302Z','#193d43')}
 ${Array.from({length:64},(_,i)=>{const x=574+i*1.85,y=183-(x-574)*.47,h=9+R()*((x-574)*.66);return [0,1,2].map(j=>ridge(x-h*.17,y-j*h*.22,h*.34,h*.64,'#163c41')).join('')}).join('')}
 <g stroke="${night?'white':'#275356'}" stroke-width="1.6" fill="none"><path d="M439 47q7 -1 10 4q3 -6 10 -6M464 32q5 0 8 4q1 -4 6 -5"/></g>
 <path d="M0 0h680v200H0z" fill="url(#veil)"/></svg>`
}
