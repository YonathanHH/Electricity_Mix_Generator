"""
Plotly chart utility functions for the Electricity Mix Generator app.
"""
import plotly.graph_objects as go
import plotly.express as px
import pandas as pd

COLOR_GREEN = "#2ecc71"
COLOR_RED = "#e74c3c"
COLOR_PALETTE = px.colors.qualitative.Set2

def plot_energy_mix_pie(df: pd.DataFrame) -> go.Figure:
    source_totals = df.groupby("energy_type")["energy_generated"].sum().reset_index()
    fig = px.pie(
        source_totals,
        values="energy_generated",
        names="energy_type",
        color_discrete_sequence=COLOR_PALETTE,
        hole=0.4
    )
    fig.update_traces(textposition="inside", textinfo="percent+label")
    fig.update_layout(margin=dict(t=20, b=20, l=20, r=20), showlegend=True)
    return fig

def plot_green_vs_conventional(df: pd.DataFrame) -> go.Figure:
    total = df["energy_generated"].sum()
    green = df[df["green_energy"] == True]["energy_generated"].sum()
    conventional = total - green
    fig = go.Figure(data=[
        go.Pie(
            labels=["Green Energy", "Conventional"],
            values=[green, conventional],
            marker_colors=[COLOR_GREEN, COLOR_RED],
            hole=0.4
        )
    ])
    fig.update_traces(textposition="inside", textinfo="percent+label")
    fig.update_layout(margin=dict(t=20, b=20, l=20, r=20))
    return fig

def plot_source_bar(df: pd.DataFrame) -> go.Figure:
    source_totals = df.groupby(["energy_type", "green_energy"])["energy_generated"].sum().reset_index()
    source_totals["color"] = source_totals["green_energy"].apply(lambda x: COLOR_GREEN if x else COLOR_RED)
    fig = px.bar(
        source_totals,
        x="energy_type",
        y="energy_generated",
        color="green_energy",
        color_discrete_map={True: COLOR_GREEN, False: COLOR_RED},
        labels={"energy_generated": "Generation (MWh)", "energy_type": "Energy Source", "green_energy": "Green Energy"},
        text_auto=True
    )
    fig.update_layout(margin=dict(t=20, b=20, l=20, r=20), xaxis_tickangle=-30)
    return fig

def plot_intermittency_bar(df: pd.DataFrame) -> go.Figure:
    total = df["energy_generated"].sum()
    intermittent = df[df["intermittent"] == True]["energy_generated"].sum()
    stable = total - intermittent
    fig = go.Figure(data=[
        go.Bar(name="Stable", x=["Stable"], y=[stable], marker_color="#3498db"),
        go.Bar(name="Intermittent", x=["Intermittent"], y=[intermittent], marker_color="#f39c12")
    ])
    fig.update_layout(
        barmode="group",
        yaxis_title="Generation (MWh)",
        margin=dict(t=20, b=20, l=20, r=20)
    )
    return fig
