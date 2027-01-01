export const stations = [
  {code:'THR', name:'تهران', slug:'tehran'},
  {code:'MHD', name:'مشهد', slug:'mashhad'},
  {code:'IFN', name:'اصفهان', slug:'isfahan'},
  {code:'TBZ', name:'تبریز', slug:'tabriz'},
  {code:'SYZ', name:'شیراز', slug:'shiraz'},
  {code:'QUM', name:'قم', slug:'qom'},
  {code:'BND', name:'بندرعباس', slug:'bandar_abbas'},
  {code:'QKC', name:'کرج', slug:'karaj'},
]

export function alibabaLink(origin, destination, day, adult) {
  if (!stations.some(s=>s.code===origin) || !stations.some(s=>s.code===destination) ||
      origin===destination || !Number.isInteger(adult) || adult<1 || adult>6) throw Error('url')
  const query = new URLSearchParams({adult,child:0,infant:0,departing:day,ticketType:'Family',isExclusive:false,isTransitCar:false})
  return 'https://www.alibaba.ir/train/'+origin+'-'+destination+'?'+query
}
