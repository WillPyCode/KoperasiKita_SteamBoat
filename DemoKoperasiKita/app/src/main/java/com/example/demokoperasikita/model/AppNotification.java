package com.example.demokoperasikita.model;

/**
 * Notifikasi ringkas yang berasal dari bootstrap API.
 */
public class AppNotification {

    private final String id;
    private final String title;
    private final String message;
    private final String type;

    public AppNotification(String id, String title, String message, String type) {
        this.id = id;
        this.title = title;
        this.message = message;
        this.type = type;
    }

    public String getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getMessage() {
        return message;
    }

    public String getType() {
        return type;
    }
}
