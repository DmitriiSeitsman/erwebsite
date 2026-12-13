export function Mark() {
  return <svg className="mark" viewBox="0 0 64 64" fill="none" stroke="white" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M16 28C9 12 26 7 36 21C51 11 61 29 44 41L37 46"/>
    <path d="M9 49Q8 44 12 37C10 33 15 26 21 27Q25 23 32 28L38 27L42 30L47 32L45 36L40 36Q35 40 33 41L37 47L33 48L27 42L26 48H22L21 41L18 39L14 44L14 49Z"/>
    <path d="M28 42L30 37M21 41L23 38M40 32h.2"/>
  </svg>
}

export function Ribbon() {
  return <svg className="ribbon" viewBox="0 0 1440 170" preserveAspectRatio="none" aria-hidden>
    <path fill="#fff" d="M0 168H410C690 168 890 139 1080 80S1330 10 1440 7V170H0Z"/>
    <path fill="#0756d9" d="M465 167C740 151 866 170 1100 102S1350 41 1440 42V140Q1190 116 1020 152Z"/>
    <path fill="#f3223b" d="M451 168C741 153 864 187 1110 126S1340 74 1440 79V154L800 170Z"/>
    <path fill="white" d="M0 166C680 166 933 184 1120 149S1330 107 1440 117V170H0Z"/>
  </svg>
}

export function Skyline(){
  return <svg className="skyline" viewBox="0 0 710 118" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" aria-hidden>
    <defs>
      <g id="house"><path d="M0 103V76H9V72L24 65L40 72V76H48V103M0 80H48M0 91H48M0 100H48M10 73H39"/>
        {[5,12,19,26,33,40].map(x=><path key={x} d={`M${x} 83v5h2v-5z m0 10v5h2v-5z`}/>)}
      </g>
      <g id="spire"><path d="M0 103V74H4V55H7L12 3L17 55H20V74H24V103M3 71H21M6 57H18M1 78H23M8 102V89Q12 82 16 89V102"/><circle cx="12" cy="64" r="3"/></g>
    </defs>
    {[0,48,96,267,315,363,411,483,531].map(x=><use key={x} href="#house" x={x}/>)}
    <use href="#spire" x="459"/>
    <path d="M144 103V72H160V65H174V44H170Q169 27 195 16V9H201V16Q227 26 226 44H222V65H236V72H267V103M198 9V0M195 4H201M178 44Q179 23 198 16Q217 24 218 44M189 44Q190 25 198 16Q207 25 207 44M170 44H226M172 48H224M172 62H224M159 75L198 61L237 75ZM158 78H238M156 99H240M144 83H160M236 83H267"/>
    {Array.from({length:8},(_,i)=><path key={i} d={`M${177+i*5.5} 49v12h2V49zM${163+i*9.5} 78v21h3V78z`}/>)}
    <path d="M0 103H686M0 108H572M180 113H493M579 103V93L643 46L648 49L584 100M583 96L612 90L625 65M639 52L623 79L594 86M612 103V98H675"/>
  </svg>
}
