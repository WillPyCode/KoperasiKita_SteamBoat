package com.example.demokoperasikita.network;

import com.google.gson.JsonElement;

import java.util.Map;

import okhttp3.MultipartBody;
import retrofit2.Call;
import retrofit2.http.Body;
import retrofit2.http.DELETE;
import retrofit2.http.GET;
import retrofit2.http.HeaderMap;
import retrofit2.http.Multipart;
import retrofit2.http.POST;
import retrofit2.http.PUT;
import retrofit2.http.Part;
import retrofit2.http.Url;

/**
 * Antarmuka Retrofit untuk seluruh request KoperasiKita.
 * GET / POST / PUT / DELETE memakai @Url absolut (mengikuti base URL aktif),
 * dan body/response JSON dipetakan oleh GsonConverterFactory.
 */
public interface ApiService {

    @GET
    Call<JsonElement> get(
            @Url String url,
            @HeaderMap Map<String, String> headers
    );

    @POST
    Call<JsonElement> post(
            @Url String url,
            @HeaderMap Map<String, String> headers,
            @Body JsonElement body
    );

    @PUT
    Call<JsonElement> put(
            @Url String url,
            @HeaderMap Map<String, String> headers,
            @Body JsonElement body
    );

    @DELETE
    Call<JsonElement> delete(
            @Url String url,
            @HeaderMap Map<String, String> headers
    );

    @Multipart
    @POST
    Call<JsonElement> postMultipart(
            @Url String url,
            @HeaderMap Map<String, String> headers,
            @Part MultipartBody.Part file
    );
}
