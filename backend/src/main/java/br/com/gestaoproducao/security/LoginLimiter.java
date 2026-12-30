package br.com.gestaoproducao.security;

import java.time.Clock;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** Bounded, process-local fixed-window throttle. Count attempts before expensive BCrypt. */
@Component
@Profile("postgres")
public class LoginLimiter {
    static final int ACCOUNT_LIMIT=5, SOURCE_LIMIT=30, MAX_KEYS=10000;
    static final long WINDOW_MS=60_000;
    private record Window(int attempts,long expires) {}
    private final Map<String,Window> sources=new HashMap<>(),accounts=new HashMap<>();
    private final Clock clock;
    public LoginLimiter(Clock clock){this.clock=clock;}
    /** Returns seconds to wait, or zero if admitted. No distinction between existing and unknown users. */
    public synchronized long acquire(String source,String username){
        long now=clock.millis();
        sources.values().removeIf(w->w.expires()<=now);
        accounts.values().removeIf(w->w.expires()<=now);
        String login=source+"|"+username.strip().toLowerCase(Locale.ROOT);
        Window s=sources.get(source),a=accounts.get(login);
        long wait=Math.max(blocked(s,SOURCE_LIMIT,now),blocked(a,ACCOUNT_LIMIT,now));
        if(wait>0)return wait;
        if(s==null&&sources.size()>=MAX_KEYS||a==null&&accounts.size()>=MAX_KEYS)return 60;
        sources.put(source,increment(s,now));accounts.put(login,increment(a,now));
        return 0;
    }
    private long blocked(Window w,int limit,long now){return w!=null&&w.attempts()>=limit?Math.max(1,(w.expires()-now+999)/1000):0;}
    private Window increment(Window w,long now){return w==null?new Window(1,now+WINDOW_MS):new Window(w.attempts()+1,w.expires());}
}
