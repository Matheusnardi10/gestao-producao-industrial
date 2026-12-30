package br.com.gestaoproducao.security;
import java.time.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class LoginLimiterTest {
    static final class MutableClock extends Clock {
        long time;
        @Override public ZoneId getZone(){return ZoneOffset.UTC;}
        @Override public Clock withZone(ZoneId zone){return this;}
        @Override public Instant instant(){return Instant.ofEpochMilli(time);}
    }
    @Test void accountLimitNormalizesAndRecovers(){
        var clock=new MutableClock();var limiter=new LoginLimiter(clock);
        for(int i=0;i<5;i++)assertEquals(0,limiter.acquire("source"," Admin "));
        assertEquals(60,limiter.acquire("source","admin"));
        assertEquals(0,limiter.acquire("source","other"));
        assertEquals(0,limiter.acquire("other","admin"));
        clock.time=59_000;assertEquals(1,limiter.acquire("source","admin"));
        clock.time=60_000;assertEquals(0,limiter.acquire("source","admin"));
    }
    @Test void sourceLimitCannotBeBypassedByChangingUsernames(){
        var clock=new MutableClock();var limiter=new LoginLimiter(clock);
        for(int i=0;i<30;i++)assertEquals(0,limiter.acquire("source","user-"+i));
        assertEquals(60,limiter.acquire("source","another"));
        assertEquals(0,limiter.acquire("another","another"));
    }
    @Test void concurrentAttemptsAreBounded() throws Exception {
        var limiter=new LoginLimiter(Clock.systemUTC());
        try(var executor=java.util.concurrent.Executors.newFixedThreadPool(8)){
            var tasks=java.util.stream.IntStream.range(0,20).mapToObj(i->(java.util.concurrent.Callable<Long>)()->limiter.acquire("source","admin")).toList();
            long admitted=0;
            for(var result:executor.invokeAll(tasks))if(result.get()==0)admitted++;
            assertEquals(5,admitted);
        }
    }
}
