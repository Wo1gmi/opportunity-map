function scene(index){
const palettes=[
['#a6abfb','#ede4ff','#aaa5f4','#7874df','#524cc5','#353399'],
['#ffbd96','#ffe8be','#ffac79','#f9835b','#d45444','#8c3540'],
['#7acecd','#eaf7d7','#88d2b1','#4aae96','#258782','#105567'],
['#6aa8ef','#def0ff','#82b9fb','#5691dd','#3063b2','#213e89'],
['#faa9b2','#ffe3cc','#f59ea4','#d86f87','#aa4973','#703568'],
['#ffca73','#fff0b9','#fbbe68','#e28b45','#c85938','#8f3435']]
let [top,bottom,a,b,c,d]=palettes[index%6]
let path=(fill,line)=>'<path fill="'+fill+'" d="'+line+'"/>', disk=(x,y,r,fill)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>'
let repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
let art=disk(268,54,33,'#fff9dd')+repeat(5,i=>'<ellipse fill="white" opacity=".5" cx="'+(i*97+13)+'" cy="'+(24+i%3*13)+'" rx="'+(24+i%2*21)+'" ry="1.4"/>')
const hills=path(a,'M0 85Q93 35 202 80T420 49V152H0Z')+path(b,'M0 120Q116 104 218 75T420 90V152H0Z')+path(c,'M0 67Q90 69 205 109T420 85V152H0Z')+path(d,'M0 116Q127 145 272 103T420 92V152H0Z')
if(index%6===0){
art+=path(a,'M0 75L34 61 70 71 127 42 172 71 257 60 275 69 314 51 402 69V150H0Z')+
path(b,'M0 96L63 75 117 87 186 38 223 65 245 75 302 92 400 51V150H0Z')+
path('#ebeaff','M186 38L146 67 177 54 171 66 191 50 202 62 199 54 222 65Z')+
path(c,'M0 70L45 78 133 105 167 100 190 95 235 86 271 91 327 69 411 54V150H0Z')+
path(d,'M0 95L99 108 182 128 253 117 311 100 410 83V150H0Z')
art+=repeat(100,i=>{let x=i*4,h=(1+Math.sin(i*24)*.6)*(10+Math.abs(i-45)*.31);return '<g transform="translate('+x+' '+(123-Math.abs(45-i)*.69)+' )">'+path(d,'M0 0l-5 16h10Z M0 -'+h+'L-4 4H4Z')+'</g>'})
}else if(index%6===1){
art+=repeat(33,i=>{let x=i*13,y=65+19*Math.sin(i*22.5);return path(a,'M'+x+' 150V'+y+'h16V150Z')})
art+=[[0,57,37],[41,74,33],[79,41,36],[115,83,34],[151,57,28],[202,77,26],[290,44,23],[330,57,40],[363,31,43],[11,96,67],[101,93,46],[166,74,36],[261,82,51],[308,65,36]].map(([x,y,w],i)=>'<g transform="translate('+x+' '+y+')">'+path(i<9?b:c,'M0 150V0L'+w+' -9V150Z')+path(i<9?c:d,'M'+w+' -9l13 7V150H'+w+'Z')+repeat(Math.floor(w/6),j=>path(bottom,'M'+(4+j*6)+' '+(6-j)+'h1V150h-1Z'))+'</g>').join('')
art+=path(d,'M0 112L76 104 101 120 149 115 205 138 278 106 360 99 404 81V150H0Z')
}else if(index%6===2){
art+=hills+[[87,74,1],[152,91,.68],[320,89,.5]].map(([x,y,s])=>'<g fill="#fffef1" transform="translate('+x+' '+y+') scale('+s+')"><path d="M-2 1L-1 -43H1L2 1Z"/><g transform="translate(0 -43)">'+repeat(3,j=>'<path transform="rotate('+(j*120+11)+')" d="M0 1L-2 -9L0 -29L1 -10Z"/>')+disk(0,0,2,'white')+'</g></g>').join('')
}else if(index%6===3){
art+=hills+path('#fff','M75 52L164 15 131 62 117 45Z')+path('#c3dafc','M117 45L164 15 108 40 111 59Z')+path(d,'M111 59L117 45 124 53Z')+'<path d="M112 55 Q54 110 -4 52" stroke="white" stroke-dasharray="4 4" fill="none"/>'
}else if(index%6===4){
art+=hills+'<g stroke="'+d+'" fill="none"><path stroke-width="5" d="M-5 99L410 77M96 35V140M293 49V145"/><path stroke-width="2" d="M-3 77Q49 77 96 39Q198 131 293 52Q342 90 404 65"/></g>'
}else art+=hills+repeat(3,i=>'<g transform="translate('+(86+i*75)+' '+(42+i%2*22)+') scale('+(1-i*.24)+')">'+path(c,'M0 26Q-35 -12 0 -18Q35 -12 0 26Z')+path(bottom,'M0 26Q-16 -12 0 -18Q16 -12 0 26Z')+path(d,'M-3 26h6v5h-6Z')+'</g>')
art+=repeat(4,i=>'<path d="M'+(202+i*12)+' '+(24+Math.sin(i*2)*8)+'q4 -1 6 3q2 -5 6 -5" fill="none" stroke="'+d+'" stroke-width="1.4"/>')
return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 130" preserveAspectRatio="xMidYMid slice"><linearGradient id="bg" x2="0" y2="1"><stop stop-color="'+top+'"/><stop offset="1" stop-color="'+bottom+'"/></linearGradient><rect width="400" height="130" fill="url(#bg)"/>'+art+'<filter id="n"><feTurbulence baseFrequency=".64" numOctaves="3" stitchTiles="stitch"/></filter><rect width="100%" height="100%" opacity=".15" filter="url(#n)"/></svg>'
}
