// BillBug deterministic GST calculator. All monetary results are integer paise.
export const states = {"01":"Jammu and Kashmir","02":"Himachal Pradesh","03":"Punjab","04":"Chandigarh","05":"Uttarakhand","06":"Haryana","07":"Delhi","08":"Rajasthan","09":"Uttar Pradesh","10":"Bihar","11":"Sikkim","12":"Arunachal Pradesh","13":"Nagaland","14":"Manipur","15":"Mizoram","16":"Tripura","17":"Meghalaya","18":"Assam","19":"West Bengal","20":"Jharkhand","21":"Odisha","22":"Chhattisgarh","23":"Madhya Pradesh","24":"Gujarat","26":"Dadra and Nagar Haveli and Daman and Diu","27":"Maharashtra","29":"Karnataka","30":"Goa","31":"Lakshadweep","32":"Kerala","33":"Tamil Nadu","34":"Puducherry","35":"Andaman and Nicobar Islands","36":"Telangana","37":"Andhra Pradesh","38":"Ladakh"};
const ut = new Set(["04","26","31","35","38"]);
export function validGSTIN(value) {
 const s=String(value||"").toUpperCase();
 if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(s)||!states[s.slice(0,2)]) return false;
 const alphabet="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
 let sum=0,f=2;
 for(let i=13;i>=0;i--){const n=alphabet.indexOf(s[i])*f;sum+=Math.floor(n/36)+n%36;f=3-f;}
 return alphabet[(36-sum%36)%36]===s[14];
}
function decimal(value,places=2) {
 const s=String(value??"0").trim()||"0";
 if(!/^\d{1,10}(\.\d{0,6})?$/.test(s)) throw new Error("Use non-negative decimal numbers (maximum 10 whole digits, 6 decimals).");
 const [a,b=""]=s.split(".");
 const n=BigInt(a+b.padEnd(6,"0"));
 return round(n,10n**BigInt(6-places));
}
const round=(n,d)=>(n+d/2n)/d;
const safe=n=>{const x=Number(n);if(!Number.isSafeInteger(x))throw new Error("Amount exceeds supported range");return x;};
export function calculate(doc) {
 if(!states[doc.sellerState]||!states[doc.pos]) throw new Error("Select valid supplier and place-of-supply states.");
 if(!Array.isArray(doc.items)||doc.items.length>300)throw new Error("Maximum 300 items.");
 const interstate=doc.sellerState!==doc.pos;
 const localLabel=ut.has(doc.sellerState)?"UTGST":"SGST";
 const rows=doc.items.map(item=>{
  const qty=decimal(item.qty,3), rate=decimal(item.price), discount=decimal(item.discount), gst=decimal(item.gst), cess=decimal(item.cess);
  if(discount>10000n||gst>10000n||cess>10000n)throw new Error("Percentage must be 0–100.");
  const gross=round(qty*rate,1000n);
  const net=round(gross*(10000n-discount),10000n);
  const taxable=doc.inclusive?round(net*10000n,10000n+gst+cess):net;
  // Inclusive rates are allocated from the gross so the invoice reconciles to the quoted price.
  const gstTotal=round(taxable*gst,10000n);
  const cessTotal=doc.inclusive?net-taxable-gstTotal:round(taxable*cess,10000n);
  // Split GST without losing an odd paisa. Inclusive rounding residual is assigned to GST if cess is zero.
  let tax=gstTotal, c=cessTotal;
  if(doc.inclusive&&cess===0n){tax=net-taxable;c=0n;}
  if(c<0n){tax+=c;c=0n;}
  const cgst=interstate?0n:round(tax,2n), sgst=interstate?0n:tax-cgst, igst=interstate?tax:0n;
  return {gross:safe(gross),discount:safe(gross-net),taxable:safe(taxable),cgst:safe(cgst),sgst:safe(sgst),igst:safe(igst),cess:safe(c),total:safe(taxable+(doc.reverse?0n:tax+c))};
 });
 const totals={gross:0,discount:0,taxable:0,cgst:0,sgst:0,igst:0,cess:0,total:0};
 for(const row of rows)for(const k of Object.keys(totals)){totals[k]+=row[k];if(!Number.isSafeInteger(totals[k]))throw new Error("Total exceeds supported range");}
 const paid=safe(decimal(doc.paid));return {rows,totals,interstate,localLabel,paid,balance:totals.total-paid};
}
export const money=p=>new Intl.NumberFormat("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2}).format(p/100);
export function validate(d) {
 const issues=[];
 const need=(key,label)=>{if(!String(d[key]||"").trim())issues.push(label+" is required.");};
 for(const [k,l] of [["seller","Supplier name"],["sellerAddress","Supplier address"],["buyer","Recipient name"],["buyerAddress","Recipient address"],["number","Invoice number"],["date","Invoice date"]])need(k,l);
 if(!validGSTIN(d.sellerGstin))issues.push("Supplier GSTIN is missing or checksum-invalid.");
 else if(d.sellerGstin.slice(0,2)!==d.sellerState)issues.push("Supplier GSTIN state does not match supplier state.");
 if(d.buyerGstin&&!validGSTIN(d.buyerGstin))issues.push("Recipient GSTIN checksum is invalid.");
 if(!/^[A-Za-z0-9/-]{1,16}$/.test(d.number||""))issues.push("Invoice number must be 1–16 permitted characters.");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date||"")||Number.isNaN(Date.parse(d.date)))issues.push("Enter a valid invoice date.");
 if(!Array.isArray(d.items)||!d.items.length)issues.push("Add at least one line item.");
 for(const [i,x] of (d.items||[]).entries()){
  if(!String(x.name||"").trim())issues.push("Item "+(i+1)+": description required.");
  if(!/^\d{4,8}$/.test(x.hsn||""))issues.push("Item "+(i+1)+": review HSN/SAC (4–8 digits).");
  if(!(Number(x.qty)>0))issues.push("Item "+(i+1)+": positive quantity required.");
  if(!String(x.unit||"").trim())issues.push("Item "+(i+1)+": unit required.");
 }
 try{calculate(d);}catch(e){issues.push(e.message);}
 return issues;
}
const small=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
const tens=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
function words(n){if(n<20)return small[n];if(n<100)return tens[Math.floor(n/10)]+(n%10?" "+words(n%10):"");for(const [v,l] of [[10000000,"crore"],[100000,"lakh"],[1000,"thousand"],[100,"hundred"]])if(n>=v)return words(Math.floor(n/v))+" "+l+(n%v?" "+words(n%v):"");}
export function amountWords(p){return (p<0?"minus ":"")+words(Math.floor(Math.abs(p)/100))+" rupees"+(Math.abs(p)%100?" and "+words(Math.abs(p)%100)+" paise":"")+" only";}
