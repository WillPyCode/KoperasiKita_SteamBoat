package com.example.demokoperasikita;

import android.content.Intent;
import android.os.Bundle;
import android.view.Menu;
import android.view.MenuItem;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;

import androidx.navigation.NavController;
import androidx.navigation.fragment.NavHostFragment;
import androidx.navigation.ui.AppBarConfiguration;
import androidx.navigation.ui.NavigationUI;

import com.example.demokoperasikita.ui.auth.LoginActivity;
import com.example.demokoperasikita.ui.notification.NotificationActivity;
import com.example.demokoperasikita.utils.WindowInsetsHelper;

import com.google.android.material.appbar.MaterialToolbar;
import com.google.android.material.bottomnavigation.BottomNavigationView;

public class MainActivity extends AppCompatActivity {

    private NavController navController;

    private AppBarConfiguration appBarConfiguration;

    private BottomNavigationView bottomNavigationView;

    private boolean taxRedirected = false;

    @Override
    protected void onResume() {
        super.onResume();

        if (!taxRedirected
                && com.example.demokoperasikita.repository.KoperasiDemoRepository
                .getInstance().getPajakTertunda() != null) {

            taxRedirected = true;

            startActivity(new Intent(
                    MainActivity.this,
                    com.example.demokoperasikita.ui.tax.TaxPaywallActivity.class
            ));

            finish();
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {

        super.onCreate(savedInstanceState);

        setContentView(R.layout.activity_main);

        // =====================================
        // SAFE AREA PIXEL 10
        // =====================================

        WindowInsetsHelper.apply(
                this,
                R.color.kk_teal_dark,
                true,
                true
        );

        // =====================================
        // TOOLBAR
        // =====================================

        MaterialToolbar toolbar =
                findViewById(R.id.toolbar);

        setSupportActionBar(toolbar);

        // =====================================
        // NAVIGATION HOST
        // =====================================

        NavHostFragment navHostFragment =
                (NavHostFragment)
                        getSupportFragmentManager()
                                .findFragmentById(
                                        R.id.nav_host_fragment
                                );

        if (navHostFragment == null) {
            return;
        }

        navController =
                navHostFragment.getNavController();

        // =====================================
        // BOTTOM NAVIGATION
        // =====================================

        bottomNavigationView =
                findViewById(R.id.bottom_nav);

        appBarConfiguration =
                new AppBarConfiguration.Builder(

                        R.id.navigation_home,

                        R.id.navigation_marketplace,

                        R.id.navigation_cart,

                        R.id.navigation_tenant,

                        R.id.navigation_profile

                ).build();

        bottomNavigationView.setOnItemSelectedListener(item -> {

            if (navController.getCurrentDestination() != null
                    && navController.getCurrentDestination().getId()
                    == item.getItemId()) {
                return true;
            }

            return NavigationUI.onNavDestinationSelected(
                    item,
                    navController
            );
        });

        bottomNavigationView.setOnItemReselectedListener(item -> {

            if (navController.getCurrentDestination() == null) return;

            if (navController.getCurrentDestination().getId()
                    == item.getItemId()) {
                return;
            }

            NavigationUI.onNavDestinationSelected(
                    item,
                    navController
            );
        });

        NavigationUI.setupActionBarWithNavController(
                this,
                navController,
                appBarConfiguration
        );

        navController.addOnDestinationChangedListener(
                (controller, destination, arguments) -> {

                    int id = destination.getId();
                    Menu menu = bottomNavigationView.getMenu();
                    boolean adaDiMenu = false;

                    for (int i = 0; i < menu.size(); i++) {
                        if (menu.getItem(i).getItemId() == id) {
                            adaDiMenu = true;
                            break;
                        }
                    }

                    if (adaDiMenu) {
                        MenuItem item = menu.findItem(id);
                        if (item != null) {
                            item.setChecked(true);
                        }
                        bottomNavigationView.setSelectedItemId(id);
                        return;
                    }

                    menu.setGroupCheckable(0, true, false);

                    for (int i = 0; i < menu.size(); i++) {
                        menu.getItem(i).setChecked(false);
                    }

                    menu.setGroupCheckable(0, true, true);
                }
        );

        // =====================================
        // WARNA INDIKATOR MENU AKTIF
        // =====================================

        bottomNavigationView.setItemActiveIndicatorColor(
                ContextCompat.getColorStateList(
                        this,
                        R.color.kk_bottom_nav_indicator
                )
        );

        // =====================================
        // BADGE KERANJANG
        // =====================================

        com.example.demokoperasikita.repository.KoperasiDemoRepository
                .getInstance()
                .getCart()
                .observe(this, items -> {

                    int jumlah = 0;

                    if (items != null) {
                        for (com.example.demokoperasikita.model.CartItem item : items) {
                            jumlah += item.getJumlah();
                        }
                    }

                    com.google.android.material.badge.BadgeDrawable badge =
                            bottomNavigationView.getOrCreateBadge(
                                    R.id.navigation_cart
                            );

                    badge.setVisible(jumlah > 0);
                    badge.setNumber(jumlah);
                    badge.setBackgroundColor(
                            ContextCompat.getColor(this, R.color.kk_error)
                    );
                });
    }

    // =========================================
    // MENU TOOLBAR
    // =========================================

    @Override
    public boolean onCreateOptionsMenu(Menu menu) {

        getMenuInflater().inflate(
                R.menu.main_menu,
                menu
        );

        return true;
    }

    // =========================================
    // AKSI MENU TOOLBAR
    // =========================================

    @Override
    public boolean onOptionsItemSelected(
            @NonNull MenuItem item
    ) {

        int id = item.getItemId();

        // NOTIFIKASI

        if (id == R.id.action_notification) {

            Intent intent = new Intent(
                    MainActivity.this,
                    NotificationActivity.class
            );

            startActivity(intent);

            return true;
        }

        // LOGOUT

        if (id == R.id.action_logout) {

            com.example.demokoperasikita.repository.KoperasiDemoRepository
                    .getInstance()
                    .logout();

            Intent intent = new Intent(
                    MainActivity.this,
                    LoginActivity.class
            );

            intent.setFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK
                            | Intent.FLAG_ACTIVITY_CLEAR_TASK
            );

            startActivity(intent);

            finish();

            return true;
        }

        return super.onOptionsItemSelected(item);
    }

    // =========================================
    // TOMBOL KEMBALI
    // =========================================

    @Override
    public boolean onSupportNavigateUp() {

        if (navController != null
                && appBarConfiguration != null) {

            return NavigationUI.navigateUp(
                    navController,
                    appBarConfiguration
            ) || super.onSupportNavigateUp();
        }

        return super.onSupportNavigateUp();
    }
}