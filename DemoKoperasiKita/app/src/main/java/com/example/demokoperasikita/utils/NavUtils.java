package com.example.demokoperasikita.utils;

import android.util.Log;

import androidx.navigation.NavController;
import androidx.navigation.NavDestination;
import androidx.navigation.NavGraph;
import androidx.navigation.NavOptions;

/**
 * Navigasi ke destination level atas (tab bawah).
 *
 * Sengaja tidak memakai saveState/restoreState seperti NavigationUI karena
 * pada Navigation 2.8.8 kombinasi tersebut dapat memetakan saved state tab
 * lain ke start destination sehingga tombol Beranda justru membuka tab lain.
 */
public final class NavUtils {

    private NavUtils() {
    }

    public static void navigateToTopLevel(
            NavController navController,
            int destinationId
    ) {
        if (navController == null || navController.getGraph() == null) {
            return;
        }

        NavDestination current = navController.getCurrentDestination();

        if (current != null && current.getId() == destinationId) {
            return;
        }

        NavGraph graph = navController.getGraph();

        NavOptions options = new NavOptions.Builder()
                .setLaunchSingleTop(true)
                .setPopUpTo(graph.getStartDestinationId(), false)
                .build();

        Log.d("KK_NAV", "NavUtils.navigate -> " + destinationId
                + " current=" + current.getId()
                + " start=" + graph.getStartDestinationId());
        navController.navigate(destinationId, null, options);
        NavDestination after = navController.getCurrentDestination();
        Log.d("KK_NAV", "NavUtils.navigate done -> "
                + (after == null ? "null" : after.getId()));
    }
}
