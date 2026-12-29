package dz.wassal.courier;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.location.*;
import android.net.Uri;
import android.os.*;
import android.text.InputType;
import android.view.*;
import android.widget.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;
import java.io.*;
import java.net.URL;
import java.util.concurrent.*;
import static android.Manifest.permission.*;

public class Main extends Activity implements LocationListener {
    private final int navy=0xff0b1628, green=0xff047857, muted=0xff526376, paper=0xfff2f6f8, white=Color.WHITE;
    private final ExecutorService pool=Executors.newSingleThreadExecutor();
    private LocationManager gps;
    private JSONArray orders=new JSONArray();
    private LinearLayout root;
    private ScrollView scroll;
    private String origin="",session="",name="";
    private int tab=0;
    private boolean demo=false,busy=false,sharing=false,visible=false,logged=false;
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private String lang(String ar,String fr){return rtl?ar:fr;}
    private boolean rtl=true;
    private void toast(String msg){Toast.makeText(this,msg,Toast.LENGTH_LONG).show();}
    private GradientDrawable shape(int c,int radius){
        GradientDrawable b=new GradientDrawable();b.setColor(c);b.setCornerRadius(dp(radius));return b;
    }
    private LinearLayout block(LinearLayout parent,int color,boolean row){
        LinearLayout v=new LinearLayout(this);v.setOrientation(row?0:1);
        int pad=row?0:dp(17);v.setPadding(pad,pad,pad,pad);
        v.setBackground(shape(color,18));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.bottomMargin=dp(12);
        parent.addView(v,lp);return v;
    }
    private TextView text(LinearLayout box,String s,int size,int color){
        TextView v=new TextView(this);v.setText(s);v.setTextColor(color);v.setTextSize(size);
        if(size>=17)v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setPadding(0,dp(3),0,dp(6));box.addView(v);return v;
    }
    private void button(LinearLayout parent,String label,boolean primary,Runnable action){
        Button b=new Button(this);b.setAllCaps(false);b.setText(label);b.setTextSize(14);
        b.setTextColor(primary?white:green);b.setBackground(shape(primary?green:0xffe3f5ee,12));
        b.setOnClickListener(v->{if(!busy)action.run();});
        boolean row=parent.getOrientation()==0;
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(row?0:-1,-2,row?1:0);
        lp.setMargins(dp(2),dp(6),dp(2),dp(3));parent.addView(b,lp);
    }
    private EditText input(LinearLayout parent,String hint,int flags){
        EditText e=new EditText(this);e.setHint(hint);e.setInputType(InputType.TYPE_CLASS_TEXT|flags);
        e.setTextSize(15);e.setSingleLine();e.setTextColor(navy);e.setHintTextColor(muted);
        e.setTextDirection(View.TEXT_DIRECTION_LTR);e.setPadding(dp(12),dp(14),dp(12),dp(14));
        e.setBackground(shape(paper,12));e.setSaveEnabled(false);
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.bottomMargin=dp(12);
        parent.addView(e,lp);return e;
    }
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        gps=(LocationManager)getSystemService(LOCATION_SERVICE);
        scroll=new ScrollView(this);scroll.setBackgroundColor(paper);
        scroll.setOnApplyWindowInsetsListener((v,insets)->{
            v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());return insets;
        });
        root=new LinearLayout(this);root.setOrientation(1);root.setPadding(dp(16),dp(18),dp(16),dp(16));
        scroll.addView(root);setContentView(scroll);
        if(!Endpoint.URL.isEmpty()){origin=Endpoint.URL;login();return;}
        Uri link=getIntent().getData();
        if(link!=null && link.isHierarchical() && "wassaldz".equals(link.getScheme()) && "pair".equals(link.getHost())){
            String code=link.getQueryParameter("server");
            if(code!=null && code.matches("[a-z0-9-]{1,63}")) origin="https://"+code+".trycloudflare.com";
            getIntent().setData(null);
        }
        if(origin.isEmpty() && !getSharedPreferences("connection",MODE_PRIVATE).contains("server"))sample();else login();
    }
    private void head(){
        root.removeAllViews();root.setLayoutDirection(rtl?View.LAYOUT_DIRECTION_RTL:View.LAYOUT_DIRECTION_LTR);
        text(root,"WASSAL DZ   /   DRIVER",15,green).setTypeface(Typeface.DEFAULT_BOLD);
        scroll.scrollTo(0,0);
    }
    private void login(){
        head();LinearLayout hero=block(root,navy,false);
        text(hero,lang("فضاء السائق","Espace livreur"),27,white);
        text(hero,lang("جولتك وطرودك والتحصيل في مكان واحد","Tournée, colis et encaissements"),15,0xffb5efd8);
        if(Endpoint.URL.isEmpty())button(hero,lang("جرّب بلا حساب","Essayer sans compte"),true,this::sample);
        LinearLayout card=block(root,white,false);
        text(card,lang("تسجيل الدخول","Connexion"),20,navy);
        SharedPreferences settings=getSharedPreferences("connection",MODE_PRIVATE);
        String saved=settings.getString("server","");
        if(origin.isEmpty()) origin=saved;
        final String value=origin;
        if(value.isEmpty()){
            text(card,lang("ربط الهاتف بالحاسوب","Associer le téléphone"),18,green);
            text(card,lang("امسح رمز QR الظاهر على حاسوبك بكاميرا الهاتف ثم اضغط فتح تطبيق وصّال.","Scannez le QR de votre ordinateur avec l’appareil photo puis ouvrez Wassal."),16,navy);
        }else{
        if(Endpoint.URL.isEmpty())text(card,lang("تأكد أن اسم الخادم يطابق حاسوبك","Vérifiez le serveur sur votre ordinateur"),13,muted);
        text(card,Uri.parse(value).getHost(),15,green).setTextDirection(View.TEXT_DIRECTION_LTR);
        EditText email=input(card,"Email",InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText pass=input(card,lang("كلمة المرور","Mot de passe"),InputType.TYPE_TEXT_VARIATION_PASSWORD);
        button(card,lang("دخول","Connexion"),true,()->{
            session="";origin=value;demo=false;toast(lang("جاري الاتصال، قد يستغرق أول دخول دقيقة","Connexion en cours, le premier accès peut prendre une minute"));
            String user=email.getText().toString().trim(),pwd=pass.getText().toString();pass.setText("");
            task(()->{
                JSONObject r=api("login",new JSONObject().put("email",user).put("password",pwd));
                if(!"driver".equals(r.getString("role"))){api("logout",new JSONObject());session="";throw new IOException();}
                JSONObject dashboard=api("dashboard",null);
                if("driver".equals(dashboard.getJSONObject("u").optString("role"))){
                    dashboard.getJSONArray("parcels");
                    settings.edit().putString("server",value).apply();
                }
                return dashboard;
            });
        });
        if(Endpoint.URL.isEmpty())button(card,lang("فصل الحاسوب","Dissocier"),false,()->{
            settings.edit().remove("server").apply();origin="";session="";login();
        });
        }
        button(root,lang("Français","العربية"),false,()->{rtl=!rtl;login();});
    }
    private void sample(){
        demo=true;logged=true;name="أمين · جولة تجريبية";tab=0;orders=new JSONArray();
        try{
            for(int i=0;i<4;i++)orders.put(new JSONObject().put("ref","DZ-210"+i)
                .put("city",new String[]{"Hydra","El Biar","Kouba","Alger"}[i])
                .put("customer",new String[]{"Nadia B.","Youcef T.","Amal D.","Lina S."}[i])
                .put("amount",1500+500*i).put("status",i==3?"delivered":"assigned"));
        }catch(JSONException impossible){throw new IllegalStateException(impossible);}
        desk();
    }
    private JSONObject api(String path,JSONObject body)throws Exception{
        HttpsURLConnection c=(HttpsURLConnection)new URL(origin+"/api/v1/"+path).openConnection();
        try{
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(10000);c.setReadTimeout(path.equals("login")?90000:15000);
            if(!session.isEmpty())c.setRequestProperty("Cookie",session);
            if(body!=null){
                c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
                try(OutputStream out=c.getOutputStream()){out.write(body.toString().getBytes("UTF-8"));}
            }
            if(c.getResponseCode()!=200)throw new IOException();
            String value=c.getHeaderField("Set-Cookie");
            if(path.equals("login")&&value!=null&&value.startsWith("wdz="))session=value.split(";")[0];
            StringBuilder result=new StringBuilder();
            try(BufferedReader reader=new BufferedReader(new InputStreamReader(c.getInputStream(),"UTF-8"))){
                String line;while((line=reader.readLine())!=null)result.append(line);
            }
            return new JSONObject(result.toString());
        }finally{c.disconnect();}
    }
    private void task(Callable<JSONObject> job){
        busy=true;pool.execute(()->{
            try{
                JSONObject r=job.call();JSONArray data=r.getJSONArray("parcels");JSONObject u=r.getJSONObject("u");
                if(!"driver".equals(u.optString("role")))throw new IOException();
                runOnUiThread(()->{busy=false;logged=true;name=u.optString("name");orders=data;desk();});
            }catch(Exception ex){runOnUiThread(()->{busy=false;toast(lang("تعذّر الاتصال أو العملية. تحقق من الحساب ثم حدّث القائمة.","Opération impossible. Vérifiez votre compte puis actualisez."));});}
        });
    }
    private void move(JSONObject p,String status){
        if(demo){try{p.put("status",status);}catch(JSONException ignored){}desk();return;}
        task(()->{api("parcels/"+p.getString("id")+"/status",new JSONObject().put("status",status)
            .put("paid","delivered".equals(status)).put("reason","Absent"));return api("dashboard",null);});
    }
    private void confirm(JSONObject p,boolean delivered){
        new AlertDialog.Builder(this).setMessage(delivered?lang("تم تحصيل المبلغ؟ ","Encaissement reçu ? ")+p.optInt("amount")+" DZD":lang("تأكيد غياب المستلم؟","Signaler une absence ?"))
            .setPositiveButton("OK",(d,i)->move(p,delivered?"delivered":"failed")).setNegativeButton(android.R.string.cancel,null).show();
    }
    private void external(String action,String uri){
        try{startActivity(new Intent(action,Uri.parse(uri)));}catch(ActivityNotFoundException e){toast(lang("لا يوجد تطبيق مناسب","Application indisponible"));}
    }
    private void desk(){
        head();int active=0;long cash=0;
        for(int i=0;i<orders.length();i++){JSONObject p=orders.optJSONObject(i);if("transit".equals(p.optString("status")))active++;if("delivered".equals(p.optString("status")))cash+=p.optInt("amount");}
        if(active==0&&sharing)stopGPS();
        LinearLayout hero=block(root,navy,false);
        text(hero,name,22,white);text(hero,lang("المبلغ المحصّل","Total encaissé"),14,0xffb5efd8);
        text(hero,cash+" DZD",28,white);
        if(demo)button(hero,lang("ربط حساب الشركة","Associer mon compte"),false,()->{logged=false;orders=new JSONArray();tab=0;login();});
        if(!demo){
            button(hero,lang("تحديث الجولة","Actualiser"),true,()->task(()->api("dashboard",null)));
            if(active>0)button(hero,sharing?lang("إيقاف مشاركة الموقع","Arrêter le GPS"):lang("مشاركة الموقع مع الشركة أثناء فتح التطبيق","Partager ma position avec la société au premier plan"),false,()->{if(sharing){stopGPS();desk();}else startGPS();});
        }
        LinearLayout filter=block(root,0,true);
        for(int i=0;i<3;i++){
            final int j=i;button(filter,rtl?new String[]{"جولتي","تم التسليم","تعذّر"}[i]:new String[]{"Tournée","Livrés","Échecs"}[i],i==tab,()->{tab=j;desk();});
        }
        int shown=0;
        java.util.List<JSONObject> list=new java.util.ArrayList<>();
        for(int i=0;i<orders.length();i++)list.add(orders.optJSONObject(i));
        list.sort((a,b)->Integer.compare(a.optInt("stop_no",99999),b.optInt("stop_no",99999)));
        for(JSONObject p:list){
            String s=p.optString("status");
            if((s.equals("delivered")?1:s.equals("failed")||s.equals("returned")?2:0)!=tab)continue;
            shown++;LinearLayout card=block(root,white,false);
            text(card,p.optString("ref")+"   ·   "+p.optString("city"),14,green);
            text(card,p.optString("customer")+"   •   "+p.optInt("amount")+" DZD",18,navy);
            for(String k:new String[]{"address","note","reason"})if(!p.isNull(k)&&!p.optString(k).isEmpty())text(card,p.optString(k),14,muted);
            if(tab!=0)continue;
            if(!demo){
                LinearLayout row=block(card,0,true);
                button(row,lang("اتصال","Appeler"),false,()->external(Intent.ACTION_DIAL,"tel:"+Uri.encode(p.optString("phone"))));
                button(row,"Maps",false,()->external(Intent.ACTION_VIEW,"https://www.google.com/maps/dir/?api=1&destination="+p.optDouble("lat")+","+p.optDouble("lng")));
            }
            if(s.equals("assigned"))button(card,lang("بدء التوصيل","Démarrer"),true,()->move(p,"transit"));
            else if(s.equals("transit")){
                button(card,lang("تأكيد التسليم","Confirmer la livraison"),true,()->confirm(p,true));
                button(card,lang("المستلم غائب","Client absent"),false,()->confirm(p,false));
            }
        }
        if(shown==0)text(root,lang("لا توجد طرود","Aucun colis"),16,muted);
        button(root,lang("خروج","Déconnexion"),false,()->{
            stopGPS();logged=false;orders=new JSONArray();tab=0;
            if(!demo){busy=true;pool.execute(()->{try{api("logout",new JSONObject());}catch(Exception ignored){}session="";runOnUiThread(()->busy=false);});}
            login();
        });
    }
    private void startGPS(){
        if(checkSelfPermission(ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{ACCESS_FINE_LOCATION,ACCESS_COARSE_LOCATION},9);return;
        }
        try{
            if(!gps.isProviderEnabled(LocationManager.GPS_PROVIDER))throw new IllegalStateException();
            gps.requestLocationUpdates(LocationManager.GPS_PROVIDER,12000,0,this);sharing=true;desk();
        }catch(Exception e){toast("GPS unavailable");}
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] grants){
        super.onRequestPermissionsResult(code,permissions,grants);
        if(code==9&&grants.length>0&&grants[0]==PackageManager.PERMISSION_GRANTED&&logged&&!demo)startGPS();
    }
    public void onLocationChanged(Location l){
        if(!visible||!sharing||demo||!l.hasAccuracy()||l.getAccuracy()>500)return;
        pool.execute(()->{try{api("position",new JSONObject().put("lat",l.getLatitude()).put("lng",l.getLongitude()).put("accuracy",l.getAccuracy()).put("consent",true));}
            catch(Exception e){runOnUiThread(()->{if(sharing){stopGPS();toast("GPS error");desk();}});}});
    }
    public void onProviderEnabled(String p){}
    public void onStatusChanged(String p,int s,Bundle b){}
    public void onProviderDisabled(String p){stopGPS();if(logged)desk();}
    private void stopGPS(){
        if(!sharing)return;
        sharing=false;gps.removeUpdates(this);
        pool.execute(()->{try{api("position",new JSONObject().put("stop",true));}catch(Exception ignored){}});
    }
    @Override protected void onResume(){super.onResume();visible=true;}
    @Override protected void onPause(){visible=false;if(sharing){stopGPS();desk();}super.onPause();}
    @Override protected void onDestroy(){pool.shutdown();super.onDestroy();}
}
