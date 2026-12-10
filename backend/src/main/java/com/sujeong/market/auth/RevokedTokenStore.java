package com.sujeong.market.auth;

import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RevokedTokenStore {

    private final Set<String> revoked = ConcurrentHashMap.newKeySet();

    public void revoke(String token) {
        revoked.add(token);
    }

    public boolean isRevoked(String token) {
        return revoked.contains(token);
    }
}