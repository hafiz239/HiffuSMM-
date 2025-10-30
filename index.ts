import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get('SMM_API_KEY');
    const apiUrl = 'https://smmbirla.com/api/v2';
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { orderId } = await req.json();

    console.log(`Checking status for order: ${orderId}`);

    // Get order from database
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (orderError || !order) {
      throw new Error('Order not found');
    }

    if (!order.api_order_id) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          order: order,
          message: 'Order pending API confirmation' 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check status with SMM API
    const apiResponse = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        key: apiKey!,
        action: 'status',
        order: order.api_order_id,
      }),
    });

    const apiResult = await apiResponse.json();
    console.log('SMM API status response:', apiResult);

    if (!apiResponse.ok) {
      throw new Error('Failed to get status from SMM API');
    }

    // Update order status in database
    const updateData: any = {
      status: apiResult.status || order.status,
    };

    if (apiResult.start_count) {
      updateData.start_count = parseInt(apiResult.start_count);
    }

    if (apiResult.remains !== undefined) {
      updateData.remains = parseInt(apiResult.remains);
    }

    const { data: updatedOrder, error: updateError } = await supabase
      .from('orders')
      .update(updateData)
      .eq('id', orderId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating order:', updateError);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        order: updatedOrder || order,
        apiStatus: apiResult 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in smm-status function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
