// Content from public posts whose original author is @mile_plusrc.
// Keep video cover stills and promotional artwork separate from run photos.
const post=code=>'https://www.instagram.com/p/'+code+'/';
const reel=code=>'https://www.instagram.com/reel/'+code+'/';
export const assetPath=(n,i=0)=>'/club/'+n+'-'+String(i).padStart(2,'0')+'.webp';
export const archive={
 27:{link:post('DbFO47pD_Jd'),type:'Event poster',description:'Mile Plus Saturday Run, Vol. XXVII, July 25'},
 40:{link:reel('DfPy9OphmcA'),type:'Recap reel',description:'The club cheering together in the Vol. 40 reel cover'},
 45:{link:reel('DgsODpgh3u2'),type:'Recap reel',description:'A group of runners with the Mile Plus banner in the Vol. 45 reel cover'},
 46:{link:post('Dg4iZEeCL4R'),recap:reel('Dg9Sdp5Pg9T'),cover:8,photos:[
   'The club gathered under the shop sign after the run',
   'Signing the register next to a pile of pink badges',
   'A morning group warm-up on the tree-lined road',
   'Runners standing in a wide circle',
   'Stretching together before setting off',
   'The front of the pack starting down the street',
   'A runner waving to the photographer',
   'Three runners passing storefronts',
   'Runners in red and black at the front of the group',
   'A runner taking a cup at the roadside',
   'A volunteer handing out a drink on the course',
   'Members handing out drinks at a table'
 ]},
 47:{link:post('DhIG5mHCEI5'),recap:reel('DhKsRYUyAoq'),cover:8,photos:[
   'A group photo outside the meeting point with partner banners',
   'Signing in at the registration table',
   'Club members waiting at the start',
   'The group gathering beneath a blue storefront',
   'The back of a white event shirt',
   'A warm-up circle in the square',
   'Runners beside a row of parked motorcycles',
   'The club listening to the briefing',
   'The group setting off on a misty morning',
   'Runners turning onto the road',
   'Running together beside a striped median',
   'Runners in white shirts on the road',
   'A pair of runners smiling and waving at the camera',
   'Club members crossing the road together',
   'Runners gathered around a table outdoors',
   'The club talking after the run',
   'A prize presentation beside the event banner',
   'A runner receiving a prize in front of the partner banners',
   'Runners posing with the Mile Plus flag'
 ]},
 48:{link:post('DhaI4f-j60Y')}
};
