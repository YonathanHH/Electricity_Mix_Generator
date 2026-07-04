"""
Database utility functions using Supabase.
Handles all CRUD operations for power plant data.
"""
import streamlit as st
import pandas as pd
from supabase import create_client, Client

GREEN_SOURCES = {'Geothermal', 'Biomass', 'Hydro', 'Wind', 'Solar', 'Nuclear'}
INTERMITTENT_SOURCES = {'Solar', 'Wind'}

@st.cache_resource
def get_supabase_client() -> Client:
    url = st.secrets["supabase"]["url"]
    key = st.secrets["supabase"]["key"]
    return create_client(url, key)

def get_all_plants() -> pd.DataFrame:
    try:
        client = get_supabase_client()
        response = client.table("power_plants").select("*").order("id").execute()
        if response.data:
            return pd.DataFrame(response.data)
        return pd.DataFrame()
    except Exception as e:
        st.error(f"Error fetching data: {e}")
        return pd.DataFrame()

def add_plant(location: str, powerplant: str, energy_type: str,
              energy_generated: float, green_energy: bool, intermittent: bool) -> bool:
    try:
        client = get_supabase_client()
        client.table("power_plants").insert({
            "location": location,
            "powerplant": powerplant,
            "energy_type": energy_type,
            "energy_generated": energy_generated,
            "green_energy": green_energy,
            "intermittent": intermittent
        }).execute()
        return True
    except Exception as e:
        st.error(f"Error adding plant: {e}")
        return False

def remove_plant(plant_id: int) -> bool:
    try:
        client = get_supabase_client()
        client.table("power_plants").delete().eq("id", plant_id).execute()
        return True
    except Exception as e:
        st.error(f"Error removing plant: {e}")
        return False

def remove_all_plants() -> bool:
    try:
        client = get_supabase_client()
        client.table("power_plants").delete().neq("id", -1).execute()
        return True
    except Exception as e:
        st.error(f"Error removing all plants: {e}")
        return False

def update_plant(plant_id: int, new_name: str, new_energy: float) -> bool:
    try:
        client = get_supabase_client()
        client.table("power_plants").update({
            "powerplant": new_name,
            "energy_generated": new_energy
        }).eq("id", plant_id).execute()
        return True
    except Exception as e:
        st.error(f"Error updating plant: {e}")
        return False

def seed_data_if_empty():
    """Seed the database with initial data if table is empty."""
    try:
        client = get_supabase_client()
        response = client.table("power_plants").select("id").limit(1).execute()
        if not response.data:
            seed = [
                {"location": "Bandung", "powerplant": "Patuha", "energy_type": "Geothermal", "energy_generated": 40.0, "green_energy": True, "intermittent": False},
                {"location": "Bandung", "powerplant": "Takuban Perahu", "energy_type": "Geothermal", "energy_generated": 40.0, "green_energy": True, "intermittent": False},
                {"location": "Cikarang", "powerplant": "Cikarang I", "energy_type": "Coal", "energy_generated": 40.0, "green_energy": False, "intermittent": False},
                {"location": "Cikarang", "powerplant": "Cikarang II", "energy_type": "Gas", "energy_generated": 60.0, "green_energy": False, "intermittent": False},
                {"location": "Cirebon", "powerplant": "Kuningan", "energy_type": "Biomass", "energy_generated": 10.0, "green_energy": True, "intermittent": False},
            ]
            client.table("power_plants").insert(seed).execute()
    except Exception as e:
        st.warning(f"Seeding skipped: {e}")

def get_summary_by_source() -> pd.DataFrame:
    df = get_all_plants()
    if df.empty:
        return pd.DataFrame()
    total = df["energy_generated"].sum()
    summary = df.groupby(["energy_type", "green_energy"])["energy_generated"].sum().reset_index()
    summary["percentage"] = (summary["energy_generated"] / total * 100).round(2)
    summary.columns = ["Energy Type", "Green Energy", "Generation (MWh)", "Percentage (%)"]
    summary = summary.sort_values("Generation (MWh)", ascending=False)
    return summary

def get_green_summary() -> dict:
    df = get_all_plants()
    if df.empty:
        return {}
    total = df["energy_generated"].sum()
    green = df[df["green_energy"] == True]["energy_generated"].sum()
    return {"green": green, "conventional": total - green, "total": total, "green_pct": green / total * 100 if total > 0 else 0}

def get_intermittency_summary() -> dict:
    df = get_all_plants()
    if df.empty:
        return {}
    total = df["energy_generated"].sum()
    intermittent = df[df["intermittent"] == True]["energy_generated"].sum()
    return {"intermittent": intermittent, "stable": total - intermittent, "total": total, "intermittent_pct": intermittent / total * 100 if total > 0 else 0}
