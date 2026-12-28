from PIL import Image, ImageChops
pairs=[('home','home-built.png','home-live.png'),('order','fx-built-order.png','fx-live-order.png'),('form','fx-built-form.png','fx-live-form.png')]
for name,a1,b1 in pairs:
    a=Image.open('/workspace/port/'+a1).convert('RGB'); b=Image.open('/workspace/port/'+b1).convert('RGB')
    if a.size!=b.size: print(name,'size differs',a.size,b.size); continue
    d=ImageChops.difference(a,b); px=list(d.getdata())
    print(name,'mean',round(sum(sum(p) for p in px)/(len(px)*3),2))
