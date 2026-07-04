"""
Electricity Generation Mix Calculator - Streamlit Web App
Author: Yonathan Hary Hutagalung
Version: 2.0.0
"""
import streamlit as st
import pandas as pd
from utils.db import (
    get_all_plants, add_plant, remove_plant, update_plant,
    seed_data_if_empty, get_summary_by_source, get_green_summary, get_intermittency_summary
)
from utils.charts import (
    plot_energy_mix_pie, plot_green_vs_conventional, plot_intermittency_bar, plot_source_bar
)

# --- Page Config ---
st.set_page_config(
    page_title="Electricity Mix Generator",
    page_icon="⚡",
    layout="wide",
    initial_sidebar_state="expanded"
)

# --- Seed data on first load ---
seed_data_if_empty()

# --- Sidebar Navigation ---
st.sidebar.title("⚡ Electricity Mix Generator")
st.sidebar.markdown("*Track your regional energy transition*")
page = st.sidebar.radio(
    "Navigate",
    ["📊 Dashboard", "📋 Data Table", "➕ Add Plant", "✏️ Update Plant", "🗑️ Remove Plant", "ℹ️ About"]
)

# =====================
# PAGE: DASHBOARD
# =====================
if page == "📊 Dashboard":
    st.title("📊 Electricity Generation Dashboard")
    st.markdown("Real-time insights into your regional electricity mix.")

    df = get_all_plants()

    if df.empty:
        st.warning("No data available. Please add power plant data first.")
    else:
        # KPI Metrics
        total_gen = df["energy_generated"].sum()
        green_gen = df[df["green_energy"] == True]["energy_generated"].sum()
        green_pct = (green_gen / total_gen * 100) if total_gen > 0 else 0
        intermittent_gen = df[df["intermittent"] == True]["energy_generated"].sum()
        intermittent_pct = (intermittent_gen / total_gen * 100) if total_gen > 0 else 0
        num_plants = len(df)

        col1, col2, col3, col4 = st.columns(4)
        col1.metric("Total Generation", f"{total_gen:,.1f} MWh")
        col2.metric("Green Energy Share", f"{green_pct:.1f}%")
        col3.metric("Intermittent Share", f"{intermittent_pct:.1f}%")
        col4.metric("Total Power Plants", num_plants)

        st.markdown("---")

        # Charts
        col_a, col_b = st.columns(2)
        with col_a:
            st.subheader("Energy Mix by Source")
            st.plotly_chart(plot_energy_mix_pie(df), use_container_width=True)
        with col_b:
            st.subheader("Green vs Conventional")
            st.plotly_chart(plot_green_vs_conventional(df), use_container_width=True)

        col_c, col_d = st.columns(2)
        with col_c:
            st.subheader("Generation by Energy Source")
            st.plotly_chart(plot_source_bar(df), use_container_width=True)
        with col_d:
            st.subheader("Intermittency Analysis")
            st.plotly_chart(plot_intermittency_bar(df), use_container_width=True)

        # Sustainability Assessment
        st.markdown("---")
        st.subheader("🌱 Sustainability Assessment")
        if green_pct >= 50:
            st.success(f"✅ Excellent! {green_pct:.1f}% green energy — renewable sources dominate the mix.")
        elif green_pct >= 30:
            st.warning(f"⚠️ Good progress at {green_pct:.1f}% green energy, but there is room for improvement.")
        else:
            st.error(f"❌ Only {green_pct:.1f}% green energy — significant opportunity to increase renewables.")

# =====================
# PAGE: DATA TABLE
# =====================
elif page == "📋 Data Table":
    st.title("📋 Electricity Generation Data")
    df = get_all_plants()

    if df.empty:
        st.warning("No data available.")
    else:
        # Summary stats
        total_gen = df["energy_generated"].sum()
        st.info(f"Showing **{len(df)} power plants** with a total generation of **{total_gen:,.1f} MWh**")

        # Display table
        display_df = df.copy()
        display_df["percentage"] = (display_df["energy_generated"] / total_gen * 100).round(2)
        display_df["percentage"] = display_df["percentage"].apply(lambda x: f"{x:.1f}%")
        st.dataframe(
            display_df[["id", "location", "powerplant", "energy_type", "energy_generated", "green_energy", "percentage", "intermittent"]],
            use_container_width=True,
            hide_index=True
        )

        # Source breakdown table
        st.markdown("---")
        st.subheader("Breakdown by Energy Source")
        summary = get_summary_by_source()
        st.dataframe(summary, use_container_width=True, hide_index=True)

# =====================
# PAGE: ADD PLANT
# =====================
elif page == "➕ Add Plant":
    st.title("➕ Add New Power Plant")

    ENERGY_TYPES = ['Geothermal', 'Diesel', 'Coal', 'Gas', 'Biomass', 'Hydro', 'Wind', 'Solar', 'Nuclear']
    GREEN_SOURCES = {'Geothermal', 'Biomass', 'Hydro', 'Wind', 'Solar', 'Nuclear'}
    INTERMITTENT_SOURCES = {'Solar', 'Wind'}

    with st.form("add_plant_form", clear_on_submit=True):
        col1, col2 = st.columns(2)
        with col1:
            location = st.text_input("Location (City/Region)", placeholder="e.g. Bandung")
            powerplant = st.text_input("Power Plant Name", placeholder="e.g. Patuha")
        with col2:
            energy_type = st.selectbox("Energy Type", ENERGY_TYPES)
            energy_generated = st.number_input("Energy Generated (MWh)", min_value=0.0, step=1.0, format="%.1f")

        is_green = energy_type in GREEN_SOURCES
        is_intermittent = energy_type in INTERMITTENT_SOURCES
        st.markdown(f"**Auto-classified:** {'🟢 Green Energy' if is_green else '🔴 Conventional'} | {'⚡ Intermittent' if is_intermittent else '🔋 Stable'}")

        submitted = st.form_submit_button("Add Power Plant", type="primary")
        if submitted:
            if not location or not powerplant:
                st.error("Location and Power Plant name cannot be empty!")
            elif energy_generated <= 0:
                st.error("Energy generated must be greater than 0!")
            else:
                success = add_plant(location, powerplant, energy_type, energy_generated, is_green, is_intermittent)
                if success:
                    st.success(f"✅ **{powerplant}** ({location}) added successfully!")
                    st.balloons()
                else:
                    st.error("Failed to add data. Check your Supabase connection.")

# =====================
# PAGE: UPDATE PLANT
# =====================
elif page == "✏️ Update Plant":
    st.title("✏️ Update Power Plant Data")
    df = get_all_plants()

    if df.empty:
        st.warning("No data available to update.")
    else:
        options = {f"ID {row['id']}: {row['powerplant']} ({row['location']})": row['id'] for _, row in df.iterrows()}
        selected_label = st.selectbox("Select Power Plant to Update", list(options.keys()))
        selected_id = options[selected_label]
        selected = df[df["id"] == selected_id].iloc[0]

        with st.form("update_form"):
            new_name = st.text_input("Power Plant Name", value=selected["powerplant"])
            new_energy = st.number_input("Energy Generated (MWh)", value=float(selected["energy_generated"]), min_value=0.0, step=1.0)
            submitted = st.form_submit_button("Update", type="primary")
            if submitted:
                success = update_plant(selected_id, new_name, new_energy)
                if success:
                    st.success(f"✅ Updated successfully!")
                else:
                    st.error("Update failed. Check your Supabase connection.")

# =====================
# PAGE: REMOVE PLANT
# =====================
elif page == "🗑️ Remove Plant":
    st.title("🗑️ Remove Power Plant")
    df = get_all_plants()

    if df.empty:
        st.warning("No data to remove.")
    else:
        options = {f"ID {row['id']}: {row['powerplant']} ({row['location']})": row['id'] for _, row in df.iterrows()}
        selected_label = st.selectbox("Select Power Plant to Remove", list(options.keys()))
        selected_id = options[selected_label]
        selected = df[df["id"] == selected_id].iloc[0]

        st.warning(f"You are about to remove: **{selected['powerplant']}** in **{selected['location']}** ({selected['energy_generated']} MWh)")

        col1, col2 = st.columns([1, 4])
        with col1:
            if st.button("🗑️ Confirm Remove", type="primary"):
                success = remove_plant(selected_id)
                if success:
                    st.success("✅ Power plant removed successfully!")
                    st.rerun()
                else:
                    st.error("Removal failed. Check your Supabase connection.")

        st.markdown("---")
        st.subheader("⚠️ Remove All Data")
        with st.expander("Danger Zone"):
            if st.button("🔴 Remove ALL Power Plants", type="secondary"):
                from utils.db import remove_all_plants
                success = remove_all_plants()
                if success:
                    st.success("All data removed.")
                    st.rerun()

# =====================
# PAGE: ABOUT
# =====================
elif page == "ℹ️ About":
    st.title("ℹ️ About This App")
    st.markdown("""
    ## Electricity Generation Mix Calculator v2.0

    A **production-ready** web application for tracking and analyzing electricity generation 
    data across different regions and energy sources.

    ### 🌱 Purpose
    This tool supports the global transition to sustainable energy by enabling:
    - Transparent energy generation monitoring
    - Renewable energy progress tracking
    - Evidence-based energy policy insights

    ### ⚙️ Tech Stack
    - **Frontend**: Streamlit
    - **Database**: Supabase (PostgreSQL)
    - **Charts**: Plotly
    - **Deployment**: Streamlit Community Cloud

    ### 👤 Author
    **Yonathan Hary Hutagalung**  
    Sustainable Energy Science Graduate | Data Scientist  
    Jakarta, Indonesia
    """)
