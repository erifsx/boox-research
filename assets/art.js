const paths={
sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5m0-15.6-1.5 1.5M5.7 18.3l-1.5 1.5',
pan:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
type:'M4 7V4h16v3M12 4v16M8 20h8',
focus:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
restore:'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6',
export:'M12 15V2M7 7l5-5 5 5M5 11H3v10h18V11h-2',
author:'M7 8a5 5 0 1 0 10 0 5 5 0 1 0-10 0M3 21a9 7 0 0 1 18 0',
search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
book:'M3 4l9 3 9-3v15l-9 3-9-3z M12 7v15',
save:'M5 3h14v18l-7-5-7 5z',
sync:'M20 10A8 8 0 0 0 5 6L3 9m0-6v6h6M4 14a8 8 0 0 0 15 4l2-3m0 6v-6h-6',
plus:'M12 4v16M4 12h16',close:'M5 5l14 14M19 5L5 19',
spark:'M10 3Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 3M19 2v6M16 5h6',
home:'M3 4h18v16H3zM7 8h10M7 12h4M7 16h4M15 12h2v4h-2z',
settings:'M3 7h5m4 0h9M3 17h10m4 0h4M8 4h4v6H8zM13 14h4v6h-4z',
back:'M21 12H3l7-7M3 12l7 7',next:'M3 12h18l-7-7m7 7l-7 7',
pen:'M3 21l2-6L17 3l4 4L9 19zM14 6l4 4',
mark:'M4 14L16 2l6 6-12 12zM5 15l-3 5h8M13 22h9',
undo:'M9 5l-6 6 6 6M3 11h12q6 0 6 8',
note:'M4 3h16v13l-5 5H4zM8 8h8M8 12h6M15 21v-5h5'}
export const icon=(name,fill='none')=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="${fill}" d="${paths[name]}"/></svg>`
export const logo='<svg viewBox="0 0 40 40" stroke="none" style="stroke:none"><path fill="#155548" d="M1 6l18 6v26L1 32zM39 6l-18 6v26l18-6z"/><path fill="#bc562e" d="M26 2h8v20l-4-4-4 4z"/></svg>'
export const art=`<svg class="land" viewBox="0 0 300 210" style="stroke-width:1.4" aria-hidden="true">
<circle cx="193" cy="67" r="43" fill="#e99761" stroke="none"/>
<path d="M72 62h91m-55-8h39m66 21h71m-44-8h23M82 36q7 0 10 5q4-6 12-7m-44 8q6 0 8 4q4-5 9-5" stroke="#396358"/>
${['M32 178L92 132 113 136 162 85 179 96 189 91 237 143 300 105','M5 210L92 161 135 170 220 115 237 119 285 84 300 93','M52 215Q143 157 178 170T300 133','M130 216Q195 207 300 158'].map((d,i)=>`<path d="${d}V225H0Z" fill="${['#b3ccbd','#81a697','#46796b','#1d5146'][i]}" stroke="#215248"/>`).join('')}
<path d="M124 125l38-40-7 25 11-7 8 10 5-17 10-5 23 25-21-11-4 7-13 10-12-10-13 7 3-9z" fill="#fffefa" stroke="none"/>
${Array.from({length:32},(_,i)=>{let x=65+i*8,h=14+(i*37%43),y=224-(x-65)*.18;return `<path fill="#163f37" stroke="none" transform="translate(${x} ${y}) scale(${h/50})" d="M0-50l-6 19h3l-7 15h4l-8 16h28L6-16h4L3-31h3z"/>`}).join('')}
</svg>`
